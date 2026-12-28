const express = require('express');
const router = express.Router();
const User = require('../models/User');
const InterviewRecord = require('../models/InterviewRecord');
const Resume = require('../models/Resume');
const QuestionBank = require('../models/QuestionBank');
const SystemConfig = require('../models/SystemConfig');
const { protect, admin } = require('../middleware/authMiddleware');
const { initDatabase } = require('../utils/sqliteDb');

// --- PUBLIC CONFIG (Accessible without login or by candidates for Announcement Banner) ---
router.get('/public-config', async (req, res) => {
    try {
        let config = await SystemConfig.findOne();
        if (!config) {
            config = await SystemConfig.create({});
        }
        res.json({
            announcementText: config.announcementText,
            isAnnouncementActive: config.isAnnouncementActive,
            maxQuestionsDefault: config.maxQuestionsDefault,
            aiEvaluationMode: config.aiEvaluationMode
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- ADMIN STATS ---
router.get('/stats', protect, admin, async (req, res) => {
    try {
        const userCount = await User.countDocuments();
        const interviewCount = await InterviewRecord.countDocuments();
        const resumeCount = await Resume.countDocuments();
        const questionCount = await QuestionBank.countDocuments();

        const db = await initDatabase();
        const scoreRes = await db.execute('SELECT AVG(overall_score) AS avgScore FROM interview_records');
        const avgScore = Math.round(Number(scoreRes.rows[0]?.avgScore || 0));

        res.json({
            users: userCount,
            interviews: interviewCount,
            resumes: resumeCount,
            questionsCount: questionCount,
            avgScore
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- USER MANAGEMENT ---
router.get('/users', protect, admin, async (req, res) => {
    try {
        const users = await User.find({}).select('-password').sort({ createdAt: -1 }).lean();
        
        const usersWithStats = await Promise.all(
            users.map(async (u) => {
                const userInterviews = await InterviewRecord.find({ userId: u._id }).select('overallScore');
                const interviewCount = userInterviews.length;
                const totalScore = userInterviews.reduce((acc, curr) => acc + (curr.overallScore || 0), 0);
                const userAvgScore = interviewCount > 0 ? Math.round(totalScore / interviewCount) : 0;

                return {
                    ...u,
                    interviewCount,
                    avgScore: userAvgScore
                };
            })
        );

        res.json(usersWithStats);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.put('/users/:id/role', protect, admin, async (req, res) => {
    try {
        const { role } = req.body;
        if (!['user', 'admin'].includes(role)) {
            return res.status(400).json({ message: 'Invalid role specified' });
        }

        const targetUser = await User.findById(req.params.id);
        if (!targetUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        const currentAdminId = String(req.user.id || req.user._id || '');
        if (targetUser._id.toString() === currentAdminId && role !== 'admin') {
            return res.status(400).json({ message: 'You cannot demote yourself from admin.' });
        }

        targetUser.role = role;
        await targetUser.save();

        res.json({ message: `Role updated to ${role}`, user: { _id: targetUser._id, role: targetUser.role } });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.delete('/users/:id', protect, admin, async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const currentAdminId = String(req.user.id || req.user._id || '');
        if (user._id.toString() === currentAdminId) {
            return res.status(400).json({ message: 'You cannot delete your own admin account.' });
        }

        await InterviewRecord.deleteMany({ userId: req.params.id });
        await Resume.deleteMany({ userId: req.params.id });
        await user.deleteOne();

        res.json({ message: 'User and all associated records deleted successfully.' });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- INTERVIEWS ---
router.get('/interviews', protect, admin, async (req, res) => {
    try {
        const interviews = await InterviewRecord.find({})
            .populate('userId', 'name email')
            .sort({ createdAt: -1 });
        res.json(interviews);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.delete('/interviews/:id', protect, admin, async (req, res) => {
    try {
        const interview = await InterviewRecord.findById(req.params.id);
        if (!interview) {
            return res.status(404).json({ message: 'Interview record not found' });
        }
        await interview.deleteOne();
        res.json({ message: 'Interview record deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- RESUMES ---
router.get('/resumes', protect, admin, async (req, res) => {
    try {
        const resumes = await Resume.find({})
            .populate('userId', 'name email')
            .sort({ uploadedAt: -1 });
        res.json(resumes);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- QUESTION BANK CRUD ---
router.get('/questions', protect, admin, async (req, res) => {
    try {
        const questions = await QuestionBank.find({}).sort({ createdAt: -1 });
        res.json(questions);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.post('/questions', protect, admin, async (req, res) => {
    try {
        const { category, roleTitle, questionText, difficulty } = req.body;
        if (!questionText) {
            return res.status(400).json({ message: 'Question text is required' });
        }

        const newQ = await QuestionBank.create({
            category: category || 'General',
            roleTitle: roleTitle || 'General Role',
            questionText,
            difficulty: difficulty || 'Medium'
        });

        res.status(201).json(newQ);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.delete('/questions/:id', protect, admin, async (req, res) => {
    try {
        const q = await QuestionBank.findById(req.params.id);
        if (!q) {
            return res.status(404).json({ message: 'Question not found' });
        }
        await q.deleteOne();
        res.json({ message: 'Question deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- SYSTEM CONFIG (GET & PUT) ---
router.get('/config', protect, admin, async (req, res) => {
    try {
        let config = await SystemConfig.findOne();
        if (!config) {
            config = await SystemConfig.create({});
        }
        res.json(config);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.put('/config', protect, admin, async (req, res) => {
    try {
        const { announcementText, isAnnouncementActive, maxQuestionsDefault, aiEvaluationMode } = req.body;
        
        let config = await SystemConfig.findOne();
        if (!config) {
            config = new SystemConfig();
        }

        if (announcementText !== undefined) config.announcementText = announcementText;
        if (isAnnouncementActive !== undefined) config.isAnnouncementActive = isAnnouncementActive;
        if (maxQuestionsDefault !== undefined) config.maxQuestionsDefault = maxQuestionsDefault;
        if (aiEvaluationMode !== undefined) config.aiEvaluationMode = aiEvaluationMode;
        config.updatedAt = Date.now();

        await config.save();
        res.json({ message: 'System Configuration Updated', config });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- DATA CSV EXPORT ENDPOINTS ---
router.get('/export/users', protect, admin, async (req, res) => {
    try {
        const users = await User.find({}).select('-password').sort({ createdAt: -1 }).lean();
        
        let csv = 'ID,Name,Email,Role,JoinedDate\n';
        users.forEach(u => {
            const name = (u.name || '').replace(/"/g, '""');
            const email = (u.email || '').replace(/"/g, '""');
            const date = new Date(u.createdAt).toISOString();
            csv += `"${u._id}","${name}","${email}","${u.role}","${date}"\n`;
        });

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="users_export.csv"');
        res.status(200).send(csv);
    } catch (error) {
        res.status(500).json({ message: 'Error generating CSV', error: error.message });
    }
});

router.get('/export/interviews', protect, admin, async (req, res) => {
    try {
        const interviews = await InterviewRecord.find({})
            .populate('userId', 'name email')
            .sort({ createdAt: -1 });

        let csv = 'InterviewID,CandidateName,CandidateEmail,OverallScore,QuestionsCount,Date\n';
        interviews.forEach(i => {
            const name = (i.userId?.name || 'Unknown').replace(/"/g, '""');
            const email = (i.userId?.email || 'N/A').replace(/"/g, '""');
            const score = i.overallScore || 0;
            const qCount = i.questions ? i.questions.length : 0;
            const date = new Date(i.createdAt).toISOString();
            csv += `"${i._id}","${name}","${email}",${score},${qCount},"${date}"\n`;
        });

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="interviews_export.csv"');
        res.status(200).send(csv);
    } catch (error) {
        res.status(500).json({ message: 'Error generating CSV', error: error.message });
    }
});

module.exports = router;
