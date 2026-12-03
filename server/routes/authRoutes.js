const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const { otpIssueLimiter, otpVerifyLimiter } = require('../middleware/rateLimiters');
const { sendOtpEmail } = require('../utils/emailService');

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_GRACE_PERIOD_MS = 60 * 60 * 1000; // 1 hour
const MAX_OTP_ATTEMPTS = 5;

function hashOtp(otp) {
    return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

function verifyOtpHash(otp, storedHash) {
    if (!otp || !storedHash) return false;
    const candidateHex = hashOtp(otp);
    const candidateBuf = Buffer.from(candidateHex, 'hex');
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (candidateBuf.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(candidateBuf, storedBuf);
}

function maskEmail(email) {
    const [local = '', domain = ''] = String(email).split('@');
    if (!domain) return email;
    const visible = local.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

function formatUserResponse(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified !== false,
        profileDetails: {
            phone: user.profileDetails?.phone || '',
            location: user.profileDetails?.location || '',
            currentRole: user.profileDetails?.currentRole || '',
            experience: user.profileDetails?.experience || '',
            education: user.profileDetails?.education || '',
            skills: user.profileDetails?.skills || '',
            linkedin: user.profileDetails?.linkedin || '',
            github: user.profileDetails?.github || '',
            summary: user.profileDetails?.summary || ''
        }
    };
}

function sanitizeProfileDetails(raw = {}) {
    if (!raw || typeof raw !== 'object') return {};
    const fields = ['phone', 'location', 'currentRole', 'experience', 'education', 'skills', 'linkedin', 'github', 'summary'];
    const cleaned = {};
    for (const key of fields) {
        if (raw[key] !== undefined) {
            cleaned[key] = String(raw[key] || '').trim();
        }
    }
    return cleaned;
}

function getOtpSlot(user, purpose) {
    if (purpose === 'login-otp') {
        return {
            hash: user.loginOtpHash,
            expiresAt: user.loginOtpExpiresAt,
            attempts: user.loginOtpAttempts || 0
        };
    }
    if (purpose === 'signup-verify') {
        return {
            hash: user.emailVerifyOtp?.hash || null,
            expiresAt: user.emailVerifyOtp?.expiresAt || null,
            attempts: user.emailVerifyOtp?.attempts || 0
        };
    }
    return {
        hash: user.resetPasswordOtp?.hash || null,
        expiresAt: user.resetPasswordOtp?.expiresAt || null,
        attempts: user.resetPasswordOtp?.attempts || 0
    };
}

function setOtpSlot(user, purpose, { hash = null, expiresAt = null, attempts = 0 }) {
    if (purpose === 'login-otp') {
        user.loginOtpHash = hash;
        user.loginOtpExpiresAt = expiresAt;
        user.loginOtpAttempts = attempts;
        return;
    }
    if (purpose === 'signup-verify') {
        user.emailVerifyOtp = { hash, expiresAt, attempts };
        return;
    }
    user.resetPasswordOtp = { hash, expiresAt, attempts };
}

async function issueOtpForPurpose(user, purpose) {
    const otp = crypto.randomInt(100000, 1000000).toString();
    setOtpSlot(user, purpose, {
        hash: hashOtp(otp),
        expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
        attempts: 0
    });
    await user.save();

    const delivery = await sendOtpEmail({
        to: user.email,
        name: user.name,
        otp,
        purpose
    });

    const otpToken = jwt.sign(
        { id: user._id, purpose },
        process.env.JWT_SECRET,
        { expiresIn: '10m' }
    );

    return {
        otpToken,
        maskedEmail: maskEmail(user.email),
        expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
        deliveryMethod: delivery.deliveryMethod,
        ...(delivery.devOtp ? { devOtp: delivery.devOtp } : {})
    };
}

function decodePurposeToken(otpToken, expectedPurpose) {
    const decoded = jwt.verify(otpToken, process.env.JWT_SECRET);
    if (!decoded || decoded.purpose !== expectedPurpose || !decoded.id) {
        const err = new Error('Invalid OTP session');
        err.statusCode = 401;
        throw err;
    }
    return decoded;
}

async function verifyOtpSubmission(user, purpose, rawOtp) {
    const cleanOtp = String(rawOtp || '').replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
        return { ok: false, status: 400, message: 'Please enter a valid 6-digit OTP' };
    }

    const slot = getOtpSlot(user, purpose);
    if (!slot.hash || !slot.expiresAt) {
        return { ok: false, status: 400, message: 'No active OTP found. Please request a new OTP.' };
    }

    if (new Date(slot.expiresAt).getTime() < Date.now()) {
        setOtpSlot(user, purpose, { hash: null, expiresAt: null, attempts: 0 });
        await user.save();
        return { ok: false, status: 400, message: 'OTP has expired. Please click Resend OTP.' };
    }

    if (slot.attempts >= MAX_OTP_ATTEMPTS) {
        setOtpSlot(user, purpose, { hash: null, expiresAt: null, attempts: 0 });
        await user.save();
        return { ok: false, status: 429, message: 'Too many invalid OTP attempts. Please request a new OTP.' };
    }

    if (!verifyOtpHash(cleanOtp, slot.hash)) {
        const nextAttempts = slot.attempts + 1;
        const remaining = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
        if (remaining === 0) {
            setOtpSlot(user, purpose, { hash: null, expiresAt: null, attempts: 0 });
            await user.save();
            return { ok: false, status: 429, message: 'Too many invalid OTP attempts. Please request a new OTP.' };
        }
        setOtpSlot(user, purpose, { hash: slot.hash, expiresAt: slot.expiresAt, attempts: nextAttempts });
        await user.save();
        return { ok: false, status: 400, message: `Invalid OTP. ${remaining} attempt(s) remaining.` };
    }

    setOtpSlot(user, purpose, { hash: null, expiresAt: null, attempts: 0 });
    return { ok: true };
}

// Signup Route (creates unverified account and sends email verification OTP)
router.post('/signup', otpIssueLimiter, async (req, res) => {
    try {
        let { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        email = email.trim().toLowerCase();
        name = name.trim();

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ message: 'Please enter a valid email address' });
        }
        if (String(password).length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters long' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        let targetUser = await User.findOne({ email });

        if (targetUser) {
            if (targetUser.isEmailVerified !== false) {
                return res.status(400).json({ message: 'User already exists with this email' });
            }
            // Allow unverified account to re-register and receive a fresh verification OTP
            targetUser.name = name;
            targetUser.password = hashedPassword;
        } else {
            targetUser = new User({
                name,
                email,
                password: hashedPassword,
                isEmailVerified: false
            });
        }

        const otpPayload = await issueOtpForPurpose(targetUser, 'signup-verify');

        res.status(201).json({
            message: otpPayload.deliveryMethod === 'email'
                ? 'Verification code sent to your email. Please verify to activate your account.'
                : 'Verification code generated. Please verify to activate your account.',
            requiresEmailVerification: true,
            ...otpPayload
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Verify Signup Email OTP
router.post('/verify-email', otpVerifyLimiter, async (req, res) => {
    try {
        const { otpToken, otp } = req.body;
        if (!otpToken || !otp) {
            return res.status(400).json({ message: 'Verification token and 6-digit OTP are required' });
        }

        let decoded;
        try {
            decoded = decodePurposeToken(otpToken, 'signup-verify');
        } catch (_) {
            return res.status(401).json({ message: 'Verification session expired. Please sign up or log in again.' });
        }

        const user = await User.findById(decoded.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const check = await verifyOtpSubmission(user, 'signup-verify', otp);
        if (!check.ok) {
            return res.status(check.status).json({ message: check.message });
        }

        user.isEmailVerified = true;
        await user.save();

        res.status(200).json({ message: 'Email verified successfully! You can now log in.' });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Resend Signup Email Verification OTP
router.post('/resend-verify-email', otpIssueLimiter, async (req, res) => {
    try {
        const { otpToken } = req.body;
        if (!otpToken) {
            return res.status(400).json({ message: 'Verification session token is required' });
        }

        let decoded;
        try {
            decoded = decodePurposeToken(otpToken, 'signup-verify');
        } catch (_) {
            return res.status(401).json({ message: 'Verification session expired. Please sign up again.' });
        }

        const user = await User.findById(decoded.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const otpPayload = await issueOtpForPurpose(user, 'signup-verify');
        res.status(200).json({
            message: otpPayload.deliveryMethod === 'email'
                ? 'A new verification code has been sent to your email'
                : 'A new verification code has been generated',
            requiresEmailVerification: true,
            ...otpPayload
        });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Login Route (Step 1: Verify password and send 6-digit OTP)
router.post('/login', otpIssueLimiter, async (req, res) => {
    try {
        let { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        email = email.trim().toLowerCase();

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ message: 'Invalid email or password' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid email or password' });
        }

        // Bypass OTP verification for admin logins
        if (user.role === 'admin') {
            const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
            return res.status(200).json({
                message: 'Login successful',
                requiresOtp: false,
                token,
                user: formatUserResponse(user)
            });
        }

        if (user.isEmailVerified === false) {
            const verifyPayload = await issueOtpForPurpose(user, 'signup-verify');
            return res.status(200).json({
                message: 'Your email is not verified yet. Please enter the verification OTP sent to your email.',
                requiresEmailVerification: true,
                ...verifyPayload
            });
        }

        // Skip OTP if this account verified a login OTP within the last 1 hour
        if (user.lastOtpVerifiedAt && (Date.now() - new Date(user.lastOtpVerifiedAt).getTime()) < OTP_GRACE_PERIOD_MS) {
            const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
            return res.status(200).json({
                message: 'Login successful',
                requiresOtp: false,
                token,
                user: formatUserResponse(user)
            });
        }

        const otpPayload = await issueOtpForPurpose(user, 'login-otp');

        res.status(200).json({
            message: otpPayload.deliveryMethod === 'email'
                ? 'Verification OTP sent to your email'
                : 'Verification OTP generated',
            requiresOtp: true,
            ...otpPayload
        });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Login Step 2: Verify 6-digit OTP and issue Auth JWT
router.post('/verify-otp', otpVerifyLimiter, async (req, res) => {
    try {
        const { otpToken, otp } = req.body;

        if (!otpToken || !otp) {
            return res.status(400).json({ message: 'OTP token and 6-digit OTP are required' });
        }

        let decoded;
        try {
            decoded = decodePurposeToken(otpToken, 'login-otp');
        } catch (_) {
            return res.status(401).json({ message: 'OTP session expired. Please log in again.' });
        }

        const user = await User.findById(decoded.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const check = await verifyOtpSubmission(user, 'login-otp', otp);
        if (!check.ok) {
            return res.status(check.status).json({ message: check.message });
        }
        user.lastOtpVerifiedAt = new Date();
        await user.save();

        const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

        res.status(200).json({
            message: 'Login successful',
            token,
            user: formatUserResponse(user)
        });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Resend Login OTP
router.post('/resend-otp', otpIssueLimiter, async (req, res) => {
    try {
        const { otpToken } = req.body;
        if (!otpToken) {
            return res.status(400).json({ message: 'OTP session token is required' });
        }

        let decoded;
        try {
            decoded = decodePurposeToken(otpToken, 'login-otp');
        } catch (_) {
            return res.status(401).json({ message: 'OTP session expired. Please enter your password again.' });
        }

        const user = await User.findById(decoded.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const otpPayload = await issueOtpForPurpose(user, 'login-otp');

        res.status(200).json({
            message: otpPayload.deliveryMethod === 'email'
                ? 'A new OTP has been sent to your email'
                : 'A new verification OTP has been generated',
            requiresOtp: true,
            ...otpPayload
        });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Forgot Password Step 1: Request Password Reset OTP
router.post('/forgot-password', otpIssueLimiter, async (req, res) => {
    try {
        const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        if (!rawEmail) {
            return res.status(400).json({ message: 'Email address is required' });
        }

        const user = await User.findOne({ email: rawEmail });
        if (!user) {
            return res.status(404).json({ message: 'No account found with this email address' });
        }

        const otpPayload = await issueOtpForPurpose(user, 'password-reset');
        res.status(200).json({
            message: otpPayload.deliveryMethod === 'email'
                ? 'Password reset OTP sent to your email'
                : 'Password reset OTP generated',
            ...otpPayload
        });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Forgot Password Step 2: Verify OTP & Set New Password
router.post('/reset-password', otpVerifyLimiter, async (req, res) => {
    try {
        const { otpToken, otp, newPassword } = req.body;
        if (!otpToken || !otp || !newPassword) {
            return res.status(400).json({ message: 'OTP token, 6-digit OTP, and new password are required' });
        }
        if (typeof newPassword !== 'string' || newPassword.length < 6) {
            return res.status(400).json({ message: 'New password must be at least 6 characters long' });
        }

        let decoded;
        try {
            decoded = decodePurposeToken(otpToken, 'password-reset');
        } catch (_) {
            return res.status(401).json({ message: 'Reset session expired. Please request a new OTP.' });
        }

        const user = await User.findById(decoded.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const check = await verifyOtpSubmission(user, 'password-reset', otp);
        if (!check.ok) {
            return res.status(check.status).json({ message: check.message });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        user.isEmailVerified = true;
        user.lastOtpVerifiedAt = null;
        await user.save();

        res.status(200).json({ message: 'Password reset successfully! You can now log in with your new password.' });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Get Logged-In User Profile
router.get('/me', protect, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json({
            user: formatUserResponse(user)
        });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Update Logged-In User Profile (supports name, email, and synced profileDetails)
router.put('/me', protect, async (req, res) => {
    try {
        const currentUser = await User.findById(req.user.id).select('-password');
        if (!currentUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        const rawName = typeof req.body.name === 'string' ? req.body.name.trim() : currentUser.name;
        const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : currentUser.email;

        if (!rawName || !rawEmail) {
            return res.status(400).json({ message: 'Name and email are required' });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(rawEmail)) {
            return res.status(400).json({ message: 'Please enter a valid email address' });
        }

        const existingEmailUser = await User.findOne({ email: rawEmail, _id: { $ne: req.user.id } });
        if (existingEmailUser) {
            return res.status(400).json({ message: 'Email is already in use by another account' });
        }

        currentUser.name = rawName;
        currentUser.email = rawEmail;

        if (req.body.profileDetails && typeof req.body.profileDetails === 'object') {
            const incoming = sanitizeProfileDetails(req.body.profileDetails);
            currentUser.profileDetails = {
                ...(currentUser.profileDetails?.toObject ? currentUser.profileDetails.toObject() : (currentUser.profileDetails || {})),
                ...incoming
            };
        }

        await currentUser.save();

        res.status(200).json({
            message: 'Profile updated successfully',
            user: formatUserResponse(currentUser)
        });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Change Logged-In User Password
router.post('/change-password', protect, async (req, res) => {
    try {
        const { newPassword } = req.body;

        if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
            return res.status(400).json({ message: 'New password must be at least 6 characters long' });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        res.status(200).json({ message: 'Password updated successfully!' });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

module.exports = router;
