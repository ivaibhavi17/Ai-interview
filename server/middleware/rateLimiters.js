const rateLimit = require('express-rate-limit');

const otpIssueLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many OTP requests from this IP. Please try again after 15 minutes.'
    }
});

const otpVerifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many verification attempts from this IP. Please try again after 15 minutes.'
    }
});

module.exports = {
    otpIssueLimiter,
    otpVerifyLimiter
};
