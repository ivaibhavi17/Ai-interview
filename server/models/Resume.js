const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    resumeText: {
        type: String,
        required: true
    },
    fileName: {
        type: String
    },
    candidateDetails: {
        fullName: { type: String, default: '' },
        email: { type: String, default: '' },
        phone: { type: String, default: '' },
        location: { type: String, default: '' },
        currentRole: { type: String, default: '' },
        experience: { type: String, default: '' },
        education: { type: String, default: '' },
        skills: { type: String, default: '' },
        linkedin: { type: String, default: '' },
        github: { type: String, default: '' },
        summary: { type: String, default: '' },
        suggestedRole: { type: String, default: '' }
    },
    uploadedAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Resume', resumeSchema);