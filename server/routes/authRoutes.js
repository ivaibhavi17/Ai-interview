const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const { getJwtSecret } = require('../utils/jwtSecret');

function formatUserResponse(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isGuest: Boolean(user.isGuest),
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

function issueAuthToken(user, expiresIn = '7d') {
    return jwt.sign(
        { id: user._id, role: user.role, isGuest: Boolean(user.isGuest) },
        getJwtSecret(),
        { expiresIn }
    );
}

// Signup Route (direct account creation & login — no email OTP)
router.post('/signup', async (req, res) => {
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

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists with this email' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({
            name,
            email,
            password: hashedPassword,
            isEmailVerified: true,
            isGuest: false
        });
        await newUser.save();

        const token = issueAuthToken(newUser, '7d');

        res.status(201).json({
            message: 'Account created successfully',
            token,
            user: formatUserResponse(newUser)
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Login Route (direct password login — no email OTP)
router.post('/login', async (req, res) => {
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

        const token = issueAuthToken(user, '7d');

        res.status(200).json({
            message: 'Login successful',
            token,
            user: formatUserResponse(user)
        });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Server error', error: error.message });
    }
});

// Guest Login Route (creates a temporary guest user & issues a 24h JWT)
router.post('/guest', async (req, res) => {
    try {
        const guestId = crypto.randomBytes(6).toString('hex');
        const guestEmail = `guest-${guestId}@guest.mockai.local`;
        const randomPassword = crypto.randomBytes(24).toString('hex');
        const hashedPassword = await bcrypt.hash(randomPassword, 10);

        const guestUser = new User({
            name: 'Guest User',
            email: guestEmail,
            password: hashedPassword,
            role: 'user',
            isGuest: true,
            isEmailVerified: true
        });
        await guestUser.save();

        const token = issueAuthToken(guestUser, '24h');

        res.status(201).json({
            message: 'Signed in as guest',
            token,
            user: formatUserResponse(guestUser)
        });
    } catch (error) {
        console.error('Guest login error:', error);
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
