const nodemailer = require('nodemailer');

function isSmtpConfigured() {
    return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createTransporter() {
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;

    return nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port,
        secure,
        auth: {
            user: (process.env.SMTP_USER || '').trim(),
            pass: (process.env.SMTP_PASS || '').replace(/\s+/g, '')
        }
    });
}

const PURPOSE_META = {
    'login-otp': {
        subject: 'Your Mock Interview AI Login Verification Code',
        title: 'Mock Interview AI — Login Verification',
        intro: 'Use the 6-digit verification code below to complete your sign-in:',
        ignore: 'If you did not attempt to log in, you can safely ignore this email.'
    },
    'signup-verify': {
        subject: 'Verify Your Mock Interview AI Email Address',
        title: 'Mock Interview AI — Email Verification',
        intro: 'Welcome! Enter the 6-digit verification code below to verify your email and activate your account:',
        ignore: 'If you did not create this account, you can safely ignore this email.'
    },
    'password-reset': {
        subject: 'Reset Your Mock Interview AI Password — OTP',
        title: 'Mock Interview AI — Password Reset',
        intro: 'Use the 6-digit OTP below to reset your password:',
        ignore: 'If you did not request a password reset, please secure your account.'
    }
};

/**
 * Sends a 6-digit OTP email via SMTP when configured, or falls back to
 * logging + returning a dev preview OTP when SMTP credentials are absent.
 */
async function sendOtpEmail({ to, name, otp, purpose = 'login-otp' }) {
    const recipientName = name || 'Candidate';
    const meta = PURPOSE_META[purpose] || PURPOSE_META['login-otp'];

    if (!isSmtpConfigured()) {
        console.log(`[OTP DEV FALLBACK] (${purpose}) OTP for ${to}: ${otp} (expires in 5 minutes)`);
        return {
            deliveryMethod: 'dev',
            devOtp: otp
        };
    }

    try {
        const transporter = createTransporter();
        const fromAddress = process.env.SMTP_FROM || `"Mock Interview AI" <${(process.env.SMTP_USER || '').trim()}>`;

        await transporter.sendMail({
            from: fromAddress,
            to,
            subject: meta.subject,
            text: `Hi ${recipientName},\n\n${meta.intro}\nOTP: ${otp}\nThis code is valid for 5 minutes.\n\n${meta.ignore}`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
                    <h2 style="margin: 0 0 12px; color: #0f172a;">${meta.title}</h2>
                    <p style="margin: 0 0 16px; color: #334155; font-size: 15px;">Hi ${recipientName},</p>
                    <p style="margin: 0 0 16px; color: #334155; font-size: 15px;">${meta.intro}</p>
                    <div style="font-size: 30px; font-weight: 800; letter-spacing: 8px; text-align: center; padding: 16px; border-radius: 10px; background: #eef2ff; color: #4338ca; margin-bottom: 16px;">
                        ${otp}
                    </div>
                    <p style="margin: 0 0 8px; color: #64748b; font-size: 13px;">This code expires in <strong>5 minutes</strong>.</p>
                    <p style="margin: 0; color: #94a3b8; font-size: 12px;">${meta.ignore}</p>
                </div>
            `
        });

        return {
            deliveryMethod: 'email'
        };
    } catch (err) {
        console.warn(`SMTP email delivery (${purpose}) failed, falling back to dev OTP log:`, err.message);
        console.log(`[OTP DEV FALLBACK] (${purpose}) OTP for ${to}: ${otp} (expires in 5 minutes)`);
        return {
            deliveryMethod: 'dev',
            devOtp: otp
        };
    }
}

async function sendLoginOtpEmail({ to, name, otp }) {
    return sendOtpEmail({ to, name, otp, purpose: 'login-otp' });
}

module.exports = {
    sendOtpEmail,
    sendLoginOtpEmail,
    isSmtpConfigured
};
