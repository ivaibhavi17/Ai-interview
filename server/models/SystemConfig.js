const mongoose = require('mongoose');

const systemConfigSchema = new mongoose.Schema({
    announcementText: {
        type: String,
        default: 'Welcome to Mock Interview AI! Practice your interviews with real-time AI feedback.'
    },
    isAnnouncementActive: {
        type: Boolean,
        default: true
    },
    maxQuestionsDefault: {
        type: Number,
        default: 5
    },
    aiEvaluationMode: {
        type: String,
        enum: ['Lenient', 'Balanced', 'Strict'],
        default: 'Balanced'
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('SystemConfig', systemConfigSchema);
