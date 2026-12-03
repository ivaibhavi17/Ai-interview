const mongoose = require('mongoose');

const participantMetricSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    name: { type: String, required: true },
    collegeRollNo: { type: String, default: 'N/A' },
    department: { type: String, default: 'Computer Science' },
    companyDrive: { type: String, default: 'General Campus Drive' },
    isAI: { type: Boolean, default: false },
    persona: { type: String, default: 'Candidate' }, // e.g. 'Aggressive Debater', 'Data Specialist', 'Moderator'
    avatar: { type: String, default: '' },
    speakingTimeSeconds: { type: Number, default: 0 },
    allottedTimeSeconds: { type: Number, default: 120 }, // 2 minutes slot
    timeUtilizationPercent: { type: Number, default: 0 },
    speechTranscript: { type: String, default: '' },
    metrics: {
        wpm: { type: Number, default: 0 }, // Words per minute
        fillerWords: { type: Number, default: 0 },
        topicRelevance: { type: Number, default: 0 }, // 0 to 100%
        sentiment: { type: String, default: 'Neutral' }, // Confident, Aggressive, Cooperative, Hesitant
        facialConfidence: { type: Number, default: 0 }, // 0 to 100%
        eyeContactPercent: { type: Number, default: 0 }, // 0 to 100%
        postureScore: { type: Number, default: 0 } // 0 to 100%
    },
    assignedRole: {
        type: String,
        enum: ['The Initiator', 'The Moderator', 'The Active Contributor', 'The Summarizer', 'The Passive Listener', 'Not Assigned'],
        default: 'The Active Contributor'
    },
    placementVerdict: {
        type: String,
        enum: ['SHORTLISTED_FOR_HR', 'BORDERLINE_REVIEW', 'NEEDS_REMEDIATION'],
        default: 'BORDERLINE_REVIEW'
    },
    overallScore: { type: Number, default: 0 }, // 0 to 10
    strengths: [{ type: String }],
    improvements: [{ type: String }],
    detailedFeedback: { type: String, default: '' }
});

const discussionTurnSchema = new mongoose.Schema({
    speakerName: { type: String, required: true },
    isAI: { type: Boolean, default: false },
    persona: { type: String, default: '' },
    text: { type: String, required: true },
    timestampSeconds: { type: Number, default: 0 },
    durationSeconds: { type: Number, default: 0 }
});

const gdSessionSchema = new mongoose.Schema({
    topic: { type: String, required: true },
    category: {
        type: String,
        enum: ['Tech & AI', 'Business & Economy', 'Social Issues', 'Current Affairs', 'Abstract & Ethics'],
        default: 'Tech & AI'
    },
    companyDrive: {
        type: String,
        default: 'General Campus Drive' // e.g. 'TCS NQT', 'Deloitte Consulting', 'Infosys Tech'
    },
    collegeRollNo: { type: String, default: 'N/A' },
    department: { type: String, default: 'Computer Science' },
    contextBackground: { type: String, default: '' },
    totalDurationSeconds: { type: Number, default: 600 }, // 10 minutes total
    slotPerParticipantSeconds: { type: Number, default: 120 }, // 2 minutes per candidate
    mode: {
        type: String,
        enum: ['solo_ai', 'multi_live', 'video_upload'],
        default: 'solo_ai'
    },
    status: {
        type: String,
        enum: ['active', 'completed'],
        default: 'completed'
    },
    participants: [participantMetricSchema],
    discussionTurns: [discussionTurnSchema],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('GDSession', gdSessionSchema);
