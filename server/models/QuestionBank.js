const mongoose = require('mongoose');

const questionBankSchema = new mongoose.Schema({
    category: {
        type: String,
        required: true,
        default: 'General'
    },
    roleTitle: {
        type: String,
        default: 'General Role'
    },
    questionText: {
        type: String,
        required: true
    },
    difficulty: {
        type: String,
        enum: ['Easy', 'Medium', 'Hard'],
        default: 'Medium'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('QuestionBank', questionBankSchema);
