const mongoose = require('mongoose');

const otpStateFields = {
    hash: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 }
};

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    isGuest: {
        type: Boolean,
        default: false
    },
    isEmailVerified: {
        type: Boolean,
        default: true
    },
    loginOtpHash: { type: String, default: null },
    loginOtpExpiresAt: { type: Date, default: null },
    loginOtpAttempts: { type: Number, default: 0 },
    lastOtpVerifiedAt: { type: Date, default: null },

    emailVerifyOtp: {
        type: new mongoose.Schema(otpStateFields, { _id: false }),
        default: () => ({})
    },
    resetPasswordOtp: {
        type: new mongoose.Schema(otpStateFields, { _id: false }),
        default: () => ({})
    },
    profileDetails: {
        phone: { type: String, default: '' },
        location: { type: String, default: '' },
        currentRole: { type: String, default: '' },
        experience: { type: String, default: '' },
        education: { type: String, default: '' },
        skills: { type: String, default: '' },
        linkedin: { type: String, default: '' },
        github: { type: String, default: '' },
        summary: { type: String, default: '' }
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('User', userSchema);
