const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const os = require('os');
const path = require('path');
const InterviewRecord = require('../models/InterviewRecord');
const { protect } = require('../middleware/authMiddleware');
const { initDatabase } = require('../utils/sqliteDb');

const uploadDir = process.env.VERCEL
    ? path.join(os.tmpdir(), 'uploads')
    : path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

// Multer setup for video chunks
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'video-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit per video
});

// Upload Video Route
router.post('/upload-video', protect, upload.single('video'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No video file uploaded' });
        }
        
        // Return the accessible URL for the video (works locally and when deployed)
        const baseUrl = (process.env.SERVER_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
        const videoUrl = `${baseUrl}/uploads/${req.file.filename}`;
        res.status(200).json({ videoUrl });
    } catch (error) {
        console.error('Video upload error:', error);
        res.status(500).json({ message: 'Server error during upload', error: error.message });
    }
});

// Save Interview Record
router.post('/save', protect, async (req, res) => {
    try {
        const { overallScore, questions, fullVideoUrl, proctoring } = req.body;

        const tabSwitches = Math.max(0, Number(proctoring?.tabSwitches) || 0);
        const faceMissingAlerts = Math.max(0, Number(proctoring?.faceMissingAlerts) || 0);
        const phoneDetections = Math.max(0, Number(proctoring?.phoneDetections) || 0);
        const multiPersonAlerts = Math.max(0, Number(proctoring?.multiPersonAlerts) || 0);
        const eyeContactScore = Math.min(100, Math.max(0, Number(proctoring?.eyeContactScore ?? 100) || 0));
        const rawIntegrity = proctoring?.integrityScore;
        const integrityScore = typeof rawIntegrity === 'number'
            ? Math.min(100, Math.max(0, Math.round(rawIntegrity)))
            : Math.max(0, 100 - tabSwitches * 10 - faceMissingAlerts * 5 - phoneDetections * 15 - multiPersonAlerts * 15);
        const warnings = Array.isArray(proctoring?.warnings)
            ? proctoring.warnings.slice(0, 30).map((w) => String(w))
            : [];

        const newRecord = new InterviewRecord({
            userId: req.user.id,
            overallScore,
            fullVideoUrl,
            proctoring: {
                tabSwitches,
                faceMissingAlerts,
                phoneDetections,
                multiPersonAlerts,
                eyeContactScore,
                integrityScore,
                warnings
            },
            questions
        });
        
        const savedRecord = await newRecord.save();
        res.status(201).json(savedRecord);
    } catch (error) {
        console.error('Save record error:', error);
        res.status(500).json({ message: 'Server error saving record', error: error.message });
    }
});

// Get Leaderboard rankings
router.get('/leaderboard', async (req, res) => {
    try {
        const db = await initDatabase();
        const result = await db.execute(`
            SELECT
                ir.user_id AS userId,
                u.data AS userData,
                COUNT(*) AS totalInterviews,
                ROUND(AVG(ir.overall_score), 1) AS avgScore,
                MAX(ir.overall_score) AS bestScore
            FROM interview_records ir
            INNER JOIN users u ON u.id = ir.user_id
            GROUP BY ir.user_id
            ORDER BY avgScore DESC, totalInterviews DESC
            LIMIT 20
        `);

        const leaderboard = result.rows.map((row) => {
            const userDoc = JSON.parse(String(row.userData));
            return {
                userId: String(row.userId),
                name: userDoc.name,
                email: userDoc.email,
                totalInterviews: Number(row.totalInterviews || 0),
                avgScore: Number(row.avgScore || 0),
                bestScore: Number(row.bestScore || 0)
            };
        });

        res.status(200).json(leaderboard);
    } catch (error) {
        console.error('Leaderboard error:', error);
        res.status(500).json({ message: 'Server error fetching leaderboard', error: error.message });
    }
});

// Get all interview records for the logged-in user
router.get('/my-history', protect, async (req, res) => {
    try {
        const records = await InterviewRecord.find({ userId: req.user.id })
            .sort({ createdAt: -1 });
        res.status(200).json(records);
    } catch (error) {
        console.error('Get my-history error:', error);
        res.status(500).json({ message: 'Server error fetching interview history', error: error.message });
    }
});

// Delete specific interview record
router.delete('/:id', protect, async (req, res) => {
    try {
        const record = await InterviewRecord.findById(req.params.id);
        if (!record) {
            return res.status(404).json({ message: 'Record not found' });
        }
        
        if (record.userId.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Not authorized to delete this record' });
        }
        
        await InterviewRecord.findByIdAndDelete(req.params.id);
        res.status(200).json({ message: 'Interview record deleted successfully' });
    } catch (error) {
        console.error('Delete record error:', error);
        res.status(500).json({ message: 'Server error deleting record', error: error.message });
    }
});

const { predictHiringMetrics } = require('../utils/mlPredictor');

// Get public profile data for candidate (No auth required for recruiter view)
router.get('/public-profile/:userId', async (req, res) => {
    try {
        const User = require('../models/User');
        const candidate = await User.findById(req.params.userId).select('name email role profileDetails createdAt');
        if (!candidate) {
            return res.status(404).json({ message: 'Candidate not found' });
        }

        const records = await InterviewRecord.find({ userId: req.params.userId }).sort({ createdAt: -1 });

        const totalInterviews = records.length;
        const avgScore = totalInterviews > 0 
            ? Math.round(records.reduce((acc, curr) => acc + (curr.overallScore || 0), 0) / totalInterviews) 
            : 0;
        const bestScore = totalInterviews > 0 ? Math.max(...records.map(r => r.overallScore || 0)) : 0;

        res.status(200).json({
            candidate,
            totalInterviews,
            avgScore,
            bestScore,
            recentInterviews: records.slice(0, 5)
        });
    } catch (error) {
        console.error('Get public profile error:', error);
        res.status(500).json({ message: 'Server error fetching public profile', error: error.message });
    }
});

// Get specific interview record
router.get('/:id', protect, async (req, res) => {
    try {
        const record = await InterviewRecord.findById(req.params.id).populate('userId', 'name email').lean();
        if (!record) {
            return res.status(404).json({ message: 'Record not found' });
        }
        
        // Ensure user is authorized to view this record (or is admin)
        const recordUserId = record.userId?._id ? record.userId._id.toString() : record.userId?.toString();
        if (recordUserId !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Not authorized to view this record' });
        }

        // Calculate analytics for ML Predictor
        const questions = record.questions || [];
        const answeredQuestions = questions.filter(q => {
            const ans = (q.userAnswer || '').trim().toLowerCase();
            return ans && ans !== 'question skipped by candidate.' && ans !== 'time ran out. no answer provided.';
        });
        const totalFillers = questions.reduce((acc, q) => acc + (q.fillerWords || 0), 0);
        const validWpms = questions.map(q => q.wpm).filter(w => w && w > 0);
        const avgWpm = validWpms.length > 0
            ? Math.round(validWpms.reduce((a, b) => a + b, 0) / validWpms.length)
            : (answeredQuestions.length > 0 ? 130 : 0);
        const answerRatio = questions.length > 0 ? (answeredQuestions.length / questions.length) : 0;
        const commScore = answeredQuestions.length > 0
            ? Math.round(Math.max(50, 100 - (totalFillers * 5)) * answerRatio)
            : 0;

        const mlPrediction = predictHiringMetrics({
            techScore: typeof record.overallScore === 'number' ? record.overallScore : 0,
            commScore,
            wpm: avgWpm,
            fillerWords: totalFillers,
            atsScore: 82
        });
        
        res.status(200).json({
            ...record,
            mlPrediction
        });
    } catch (error) {
        console.error('Get record error:', error);
        res.status(500).json({ message: 'Server error fetching record', error: error.message });
    }
});

module.exports = router;
