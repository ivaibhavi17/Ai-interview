const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const os = require('os');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const Resume = require('../models/Resume');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const { extractCandidateDetails } = require('../utils/resumeParser');

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const uploadDir = process.env.VERCEL
    ? path.join(os.tmpdir(), 'uploads')
    : path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

function isPdfFile(file) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    return file.mimetype === 'application/pdf' || ext === '.pdf';
}

function isDocxFile(file) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    return file.mimetype === DOCX_MIME || ext === '.docx';
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (isPdfFile(file) || isDocxFile(file)) {
            cb(null, true);
        } else {
            cb(new Error('Only PDF and DOCX files are allowed'));
        }
    }
});

async function extractTextFromUploadedResume(file, dataBuffer) {
    if (isDocxFile(file)) {
        const result = await mammoth.extractRawText({ buffer: dataBuffer });
        return (result.value || '').trim();
    }
    const pdfData = await pdfParse(dataBuffer);
    return (pdfData.text || '').trim();
}

function buildAtsAnalysis(resumeText) {
    const textLower = resumeText.toLowerCase();
    const industryKeywords = [
        'react', 'node', 'javascript', 'typescript', 'python', 'java', 'html', 'css',
        'git', 'github', 'sql', 'mongodb', 'docker', 'aws', 'rest api', 'agile',
        'problem solving', 'teamwork', 'communication', 'leadership', 'project management'
    ];

    const foundKeywords = [];
    const missingKeywords = [];

    industryKeywords.forEach((kw) => {
        if (textLower.includes(kw)) {
            foundKeywords.push(kw.toUpperCase());
        } else {
            missingKeywords.push(kw.toUpperCase());
        }
    });

    const wordCount = resumeText.split(/\s+/).filter(Boolean).length;
    const baseScore = Math.min(50, Math.round((foundKeywords.length / industryKeywords.length) * 50));

    let sectionBonus = 0;
    if (textLower.includes('experience') || textLower.includes('work')) sectionBonus += 15;
    if (textLower.includes('education') || textLower.includes('university') || textLower.includes('college')) sectionBonus += 15;
    if (textLower.includes('projects') || textLower.includes('portfolio')) sectionBonus += 10;
    if (wordCount >= 200 && wordCount <= 1000) sectionBonus += 10;

    const atsScore = Math.min(98, Math.max(45, baseScore + sectionBonus));

    const recommendedRoles = [];
    if (textLower.includes('react') || textLower.includes('frontend') || textLower.includes('javascript')) {
        recommendedRoles.push('Frontend Web Engineer');
    }
    if (textLower.includes('node') || textLower.includes('backend') || textLower.includes('python') || textLower.includes('sql')) {
        recommendedRoles.push('Backend Systems Developer');
    }
    if (textLower.includes('full stack') || (textLower.includes('react') && textLower.includes('node'))) {
        recommendedRoles.push('Full Stack Software Engineer');
    }
    if (recommendedRoles.length === 0) {
        recommendedRoles.push('Software Engineer', 'IT Project Specialist');
    }

    const suggestions = [];
    if (wordCount < 200) suggestions.push('Resume is very short. Add more details about your work experience and projects.');
    if (missingKeywords.includes('GIT') || missingKeywords.includes('GITHUB')) suggestions.push('Consider adding version control skills (Git / GitHub).');
    if (missingKeywords.includes('REST API')) suggestions.push('Add API integration skills or RESTful services.');
    if (!textLower.includes('projects')) suggestions.push('Include a dedicated Projects section with measurable impact.');

    return {
        atsScore,
        foundKeywords,
        missingKeywords: missingKeywords.slice(0, 6),
        recommendedRoles,
        suggestions,
        wordCount
    };
}

// Protect all resume endpoints with JWT authentication
router.use(protect);

// Upload & Parse Resume Route (PDF or DOCX)
router.post('/upload', (req, res, next) => {
    upload.single('resume')(req, res, (err) => {
        if (err) {
            return res.status(400).json({ message: err.message || 'Invalid file upload' });
        }
        next();
    });
}, async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const userId = req.user.id;
        if (req.file.size === 0) {
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            return res.status(400).json({
                message: 'The uploaded file is empty (0 bytes). Please upload a valid resume document.'
            });
        }

        const dataBuffer = fs.readFileSync(req.file.path);
        if (!dataBuffer || dataBuffer.length === 0) {
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            return res.status(400).json({
                message: 'The uploaded resume file contains no data stream.'
            });
        }

        let resumeText = '';
        try {
            resumeText = await extractTextFromUploadedResume(req.file, dataBuffer);
        } catch (parseErr) {
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            return res.status(400).json({
                message: 'Unable to parse resume. The PDF/DOCX file may be corrupted or password-protected.',
                error: parseErr.message
            });
        }

        if (!resumeText) {
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            return res.status(400).json({
                message: 'No readable text found in the uploaded file. Please upload a text-based PDF or DOCX resume.'
            });
        }

        const { candidateDetails, extractionSource } = await extractCandidateDetails(resumeText);

        const newResume = new Resume({
            userId,
            resumeText,
            fileName: req.file.originalname,
            candidateDetails
        });
        await newResume.save();

        if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        const atsAnalysis = buildAtsAnalysis(resumeText);

        res.status(201).json({
            message: 'Resume uploaded and parsed successfully',
            resumeId: newResume._id,
            fileType: isDocxFile(req.file) ? 'docx' : 'pdf',
            preview: resumeText.substring(0, 300),
            candidateDetails,
            extractionSource,
            atsAnalysis
        });
    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) {
            try { fs.unlinkSync(req.file.path); } catch (_) {}
        }
        res.status(500).json({ message: 'Server error during resume processing', error: error.message });
    }
});

// Update auto-filled candidate details on an uploaded resume (and optionally sync to User profile)
router.put('/:id/candidate-details', async (req, res) => {
    try {
        const { candidateDetails, syncToProfile } = req.body;
        if (!candidateDetails || typeof candidateDetails !== 'object') {
            return res.status(400).json({ message: 'candidateDetails object is required' });
        }

        const existingResume = await Resume.findById(req.params.id);
        if (!existingResume) {
            return res.status(404).json({ message: 'Resume not found' });
        }
        if (existingResume.userId.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Not authorized to update this resume' });
        }

        const sanitized = {
            fullName: String(candidateDetails.fullName || '').trim(),
            email: String(candidateDetails.email || '').trim().toLowerCase(),
            phone: String(candidateDetails.phone || '').trim(),
            location: String(candidateDetails.location || '').trim(),
            currentRole: String(candidateDetails.currentRole || '').trim(),
            experience: String(candidateDetails.experience || '').trim(),
            education: String(candidateDetails.education || '').trim(),
            skills: String(candidateDetails.skills || '').trim(),
            linkedin: String(candidateDetails.linkedin || '').trim(),
            github: String(candidateDetails.github || '').trim(),
            summary: String(candidateDetails.summary || '').trim(),
            suggestedRole: String(candidateDetails.suggestedRole || '').trim()
        };

        existingResume.candidateDetails = sanitized;
        await existingResume.save();

        let updatedUser = null;
        if (syncToProfile) {
            const userDoc = await User.findById(req.user.id).select('-password');
            if (userDoc) {
                if (sanitized.fullName) {
                    userDoc.name = sanitized.fullName;
                }
                userDoc.profileDetails = {
                    phone: sanitized.phone,
                    location: sanitized.location,
                    currentRole: sanitized.currentRole,
                    experience: sanitized.experience,
                    education: sanitized.education,
                    skills: sanitized.skills,
                    linkedin: sanitized.linkedin,
                    github: sanitized.github,
                    summary: sanitized.summary
                };
                await userDoc.save();
                updatedUser = {
                    id: userDoc._id,
                    name: userDoc.name,
                    email: userDoc.email,
                    role: userDoc.role,
                    profileDetails: userDoc.profileDetails
                };
            }
        }

        res.status(200).json({
            message: 'Candidate details updated successfully',
            candidateDetails: existingResume.candidateDetails,
            ...(updatedUser ? { syncedUser: updatedUser } : {})
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error updating candidate details', error: error.message });
    }
});

module.exports = router;
