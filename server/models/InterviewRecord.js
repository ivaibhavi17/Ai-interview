const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
    questionText: { type: String, required: true },
    userAnswer: { type: String, required: true },
    feedback: { type: String },
    score: { type: Number, default: 0 },
    difficulty: { type: String, default: 'Medium' },
    videoUrl: { type: String },
    fillerWords: { type: Number, default: 0 },
    wpm: { type: Number, default: 0 },
    followUpQuestion: { type: String },
    isFollowUp: { type: Boolean, default: false }
});

const interviewRecordSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    overallScore: { type: Number, default: 0 },
    fullVideoUrl: { type: String },
    proctoring: {
        tabSwitches: { type: Number, default: 0 },
        faceMissingAlerts: { type: Number, default: 0 },
        phoneDetections: { type: Number, default: 0 },
        multiPersonAlerts: { type: Number, default: 0 },
        eyeContactScore: { type: Number, default: 100 },
        integrityScore: { type: Number, default: 100 },
        warnings: [{ type: String }]
    },
    questions: [questionSchema],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('InterviewRecord', interviewRecordSchema);
