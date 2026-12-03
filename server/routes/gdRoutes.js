const express = require('express');
const router = express.Router();
const Groq = require('groq-sdk');
const GDSession = require('../models/GDSession');
const { protect } = require('../middleware/authMiddleware');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || 'dummy_key' });

const CANDIDATE_MODELS = [
    process.env.GROQ_MODEL,
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'allam-2-7b'
].filter(Boolean);

const MODELS_TO_TRY = [...new Set(CANDIDATE_MODELS)];

async function getGroqChatCompletion(messages, options = {}) {
    let lastError = null;
    for (const model of MODELS_TO_TRY) {
        try {
            const completion = await groq.chat.completions.create({
                messages,
                model,
                response_format: { type: 'json_object' },
                ...options
            });
            return completion;
        } catch (err) {
            lastError = err;
            const isModelMissing = err.status === 404 || err.code === 'model_not_found' || (err.message && err.message.includes('does not exist'));
            const isRateLimitOrServer = err.status === 429 || err.status >= 500;
            if (isModelMissing || isRateLimitOrServer) {
                continue;
            }
            throw err;
        }
    }
    throw lastError || new Error('All candidate Groq models failed');
}

function safeParseJson(text) {
    if (!text || typeof text !== 'string') return {};
    try {
        return JSON.parse(text);
    } catch (_) {
        let cleaned = text.trim();
        if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
        }
        try {
            return JSON.parse(cleaned);
        } catch (e2) {
            const startObj = cleaned.indexOf('{');
            const endObj = cleaned.lastIndexOf('}');
            if (startObj !== -1 && endObj !== -1 && endObj > startObj) {
                return JSON.parse(cleaned.slice(startObj, endObj + 1));
            }
            throw e2;
        }
    }
}

// Pre-curated high-impact GD topics library
const CURATED_TOPICS = [
    {
        id: 'tech-ai-jobs',
        topic: 'Will Artificial Intelligence Create More Opportunities Than It Destroys?',
        category: 'Tech & AI',
        contextBackground: 'As autonomous AI agents and LLMs enter white-collar industries, fears of mass displacement clash with predictions of unprecedented productivity and novel job sectors.',
        pointers: [
            'Automation vs Human Ingenuity',
            'Reskilling workforce & educational reforms',
            'Economic inequality vs democratized technology'
        ]
    },
    {
        id: 'work-from-home-vs-office',
        topic: 'Remote Work vs Return to Office: Striking the Balance Between Productivity and Corporate Culture',
        category: 'Business & Economy',
        contextBackground: 'Global tech leaders debate whether virtual workplaces boost output and flexibility, or damage mentorship, serendipitous innovation, and team cohesion.',
        pointers: [
            'Work-life harmony vs burnout blur',
            'Impact on junior engineers and team bonding',
            'Hybrid model as a sustainable middle-ground'
        ]
    },
    {
        id: 'social-media-free-speech',
        topic: 'Should Social Media Algorithms Be Regulated by Government Oversight?',
        category: 'Social Issues',
        contextBackground: 'Echo chambers, misinformation spread, and addictive feed algorithms raise questions on democratic sovereignty versus freedom of expression.',
        pointers: [
            'User privacy and data sovereignty',
            'Algorithmic bias and mental health impacts',
            'Freedom of speech vs prevention of polarization'
        ]
    },
    {
        id: 'ev-infrastructure',
        topic: 'Electric Vehicles in Developing Economies: Solution to Climate Change or Premature Ambition?',
        category: 'Current Affairs',
        contextBackground: 'Governments incentivize EV transitions, yet grid reliance on fossil fuels, charging scarcity, and battery disposal pose significant bottlenecks.',
        pointers: [
            'Clean energy transition and emissions reduction',
            'Charging infrastructure bottlenecks and affordability',
            'Battery lifecycle and ethical mineral sourcing'
        ]
    },
    {
        id: 'ethics-gene-editing',
        topic: 'CRISPR & Human Genetic Engineering: Ethical Nightmare or Medical Revolution?',
        category: 'Abstract & Ethics',
        contextBackground: 'Eliminating hereditary illnesses vs designer babies and genetic divide between economic classes.',
        pointers: [
            'Eradication of incurable genetic disorders',
            'Eugenics risks and social stratification',
            'International regulatory frameworks'
        ]
    }
];

// 1. GET /api/gd/topics - Return curated topics
router.get('/topics', (req, res) => {
    try {
        const { category } = req.query;
        let list = CURATED_TOPICS;
        if (category && category !== 'All') {
            list = list.filter(t => t.category.toLowerCase() === category.toLowerCase());
        }
        res.status(200).json({ success: true, count: list.length, topics: list });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch topics', error: err.message });
    }
});

// 2. POST /api/gd/generate-topic - Dynamic AI Topic Generator
router.post('/generate-topic', async (req, res) => {
    try {
        const { category = 'Tech & AI', customPrompt = '' } = req.body;

        const prompt = `
You are an expert GD (Group Discussion) moderator at top business schools and corporate recruitment drives.
Generate an engaging, controversial, and balanced Group Discussion topic in the category: "${category}".
${customPrompt ? `Candidate preference / focus: "${customPrompt}".` : ''}

Requirements:
- Topic should not have an obvious single "correct" answer (it must encourage healthy two-sided debate).
- Provide a 2-sentence background context explaining why this topic matters today.
- Provide 3 bullet-point discussion angles (pro, con, and systemic view).

Respond ONLY with a JSON object:
{
  "topic": "Topic Title as a Thought-Provoking Question",
  "category": "${category}",
  "contextBackground": "Short 2-sentence overview",
  "pointers": ["Angle 1", "Angle 2", "Angle 3"]
}
`;

        const completion = await getGroqChatCompletion([
            { role: 'system', content: 'You are an expert GD moderator. Always respond with valid JSON only.' },
            { role: 'user', content: prompt }
        ]);

        const raw = completion.choices[0]?.message?.content || '{}';
        const parsed = safeParseJson(raw);

        res.status(200).json({
            success: true,
            topic: parsed.topic || 'Is Rapid Technological Disruption Outpacing Human Ethics?',
            category: parsed.category || category,
            contextBackground: parsed.contextBackground || 'Modern automation brings unprecedented efficiency while posing ethical dilemmas in workforce displacement.',
            pointers: parsed.pointers || ['Productivity surge', 'Societal displacement', 'Policy adaptation']
        });
    } catch (err) {
        console.error('Error generating GD topic:', err);
        // Fallback to random curated topic
        const randomTopic = CURATED_TOPICS[Math.floor(Math.random() * CURATED_TOPICS.length)];
        res.status(200).json({ success: true, ...randomTopic, isFallback: true });
    }
});

// 3. POST /api/gd/generate-bot-speeches - Generate realistic statements for 3 AI Bot Debaters
router.post('/generate-bot-speeches', async (req, res) => {
    try {
        const { topic, contextBackground = '' } = req.body;
        if (!topic) {
            return res.status(400).json({ success: false, message: 'Topic is required' });
        }

        const prompt = `
You are orchestrating a high-stakes campus placement Group Discussion (GD) on the topic:
"${topic}"
Context: "${contextBackground}"

Generate realistic, natural spoken statements for 3 diverse AI peer participants in this group discussion:
1. "Rohan Sharma" (Persona: Analytical & Data-Driven, speaks with facts and structured logic).
2. "Ananya Iyer" (Persona: Critical Thinker & Counter-Debater, challenges conventional assumptions passionately).
3. "Vikram Malhotra" (Persona: Diplomatic Mediator, balances both arguments, seeks actionable middle-ground).

Guidelines:
- Each statement must sound like natural, spoken English in a professional college GD (around 45 to 65 words each).
- They should reference each other naturally (e.g. "Building on what Rohan pointed out...", "While I understand that perspective, we cannot overlook...").
- At the end, Vikram should open the floor to the user: "We'd love to hear another perspective on this."

Respond ONLY with a JSON object:
{
  "botSpeeches": [
    {
      "name": "Rohan Sharma",
      "persona": "Analytical & Data-Driven",
      "speech": "Statement text...",
      "durationSeconds": 25
    },
    {
      "name": "Ananya Iyer",
      "persona": "Critical Thinker & Challenger",
      "speech": "Statement text...",
      "durationSeconds": 28
    },
    {
      "name": "Vikram Malhotra",
      "persona": "Diplomatic Mediator",
      "speech": "Statement text...",
      "durationSeconds": 25
    }
  ]
}
`;

        const completion = await getGroqChatCompletion([
            { role: 'system', content: 'You generate realistic GD dialogues strictly in JSON.' },
            { role: 'user', content: prompt }
        ]);

        const raw = completion.choices[0]?.message?.content || '{}';
        const parsed = safeParseJson(raw);

        res.status(200).json({
            success: true,
            topic,
            botSpeeches: parsed.botSpeeches || [
                {
                    name: 'Rohan Sharma',
                    persona: 'Analytical & Data-Driven',
                    speech: `Looking at current market statistics on "${topic}", companies adopting modern strategies report a 35% productivity jump. However, without concrete governance, scalability remains vulnerable.`,
                    durationSeconds: 25
                },
                {
                    name: 'Ananya Iyer',
                    persona: 'Critical Thinker & Challenger',
                    speech: `I appreciate Rohan's data, but numbers don't tell the complete story. The socio-economic disparity this creates cannot be dismissed lightly. Who bears the cost when systems fail?`,
                    durationSeconds: 28
                },
                {
                    name: 'Vikram Malhotra',
                    persona: 'Diplomatic Mediator',
                    speech: `Both points are crucial. We need technological momentum, but guarded by ethical guardrails. Let us invite our other group member to share their point of view on this.`,
                    durationSeconds: 24
                }
            ]
        });
    } catch (err) {
        console.error('Error generating bot speeches:', err);
        res.status(500).json({ success: false, message: 'Failed to generate bot speeches', error: err.message });
    }
});

// 4. POST /api/gd/evaluate - Multimodal Evaluation of Human Participant's Turn
router.post('/evaluate', async (req, res) => {
    try {
        const {
            topic,
            speechTranscript,
            speakingTimeSeconds = 0,
            allottedTimeSeconds = 120, // 2-minute slot
            facialEmotions = {}, // e.g. { confident: 60, neutral: 30, nervous: 10 }
            discussionHistory = []
        } = req.body;

        if (!topic) {
            return res.status(400).json({ success: false, message: 'Topic is required' });
        }

        const candidateSpeech = (speechTranscript || '').trim();
        const spokenSecs = Number(speakingTimeSeconds) || 0;
        const allottedSecs = Number(allottedTimeSeconds) || 120;

        // 1. Mathematical Time Utilization (e.g. 100s / 120s = 83.3%)
        const timeUtilizationPercent = allottedSecs > 0 ? Math.min(100, Math.round((spokenSecs / allottedSecs) * 100)) : 0;

        // 2. Word Count & WPM (Words Per Minute)
        const words = candidateSpeech.length > 0 ? candidateSpeech.split(/\s+/).filter(Boolean) : [];
        const wordCount = words.length;
        const minutes = Math.max(0.1, spokenSecs / 60);
        const wpm = candidateSpeech ? Math.round(wordCount / minutes) : 0;

        // 3. Filler Words Heuristic Count
        const fillerPattern = /\b(um|uh|like|you know|basically|actually|sort of|kind of|i mean)\b/gi;
        const localFillerMatches = candidateSpeech.match(fillerPattern) || [];
        const localFillerCount = localFillerMatches.length;

        // 4. AI-based Deep Semantic Evaluation
        const prompt = `
You are an expert Group Discussion (GD) Evaluator at an elite Corporate Recruitment Panel.
A candidate participated in a 10-minute GD on the topic: "${topic}".
Each participant is allotted a 2-minute speaking slot (${allottedSecs} seconds).

Candidate's Performance Data:
- Transcribed Speech: "${candidateSpeech || 'No answer spoken / candidate remained silent'}"
- Time Utilized: ${spokenSecs} seconds out of ${allottedSecs} seconds (${timeUtilizationPercent}%)
- Speech Pace: ${wpm} WPM
- Filler Words Detected: ${localFillerCount}
- Facial Expressions: Confident ${facialEmotions.confident || 50}%, Neutral ${facialEmotions.neutral || 30}%, Nervous ${facialEmotions.nervous || 20}%

Evaluate the candidate objectively across these dimensions:
1. "topicRelevance": Score from 0 to 100 based on how closely their points address "${topic}". If silent or off-topic, give < 30.
2. "sentiment": One of ["Positive & Confident", "Constructive & Cooperative", "Aggressive / Dominating", "Passive / Hesitant"].
3. "assignedRole": Select one badge: ["The Initiator", "The Moderator", "The Active Contributor", "The Summarizer", "The Passive Listener"].
4. "timeScore": Score from 0 to 10 based on slot utilization (Optimal: 75% to 95% = 8-10, Over-speaking > 105% = 6-7, Under-speaking < 40% = 2-4).
5. "speechScore": Score from 0 to 10 based on fluency, pace (ideal 120-150 WPM), and low fillers.
6. "contentScore": Score from 0 to 10 based on logic, depth, and originality.
7. "gesturesScore": Score from 0 to 10 based on facial composure and poise.
8. "overallScore": Single weighted composite score from 0.0 to 10.0.
9. "strengths": Array of 2-3 specific strengths displayed.
10. "improvements": Array of 2-3 actionable tips for their next GD.
11. "summaryRemark": 1-2 sentence executive feedback summary.

Respond ONLY with a JSON object:
{
  "topicRelevance": 78,
  "sentiment": "Positive & Confident",
  "assignedRole": "The Active Contributor",
  "timeScore": 8.5,
  "speechScore": 7.5,
  "contentScore": 8.0,
  "gesturesScore": 7.8,
  "overallScore": 7.8,
  "strengths": ["Clear articulation", "Structured argument"],
  "improvements": ["Support claims with real-world case studies", "Reduce filler pause frequency"],
  "summaryRemark": "Solid performance with good time discipline. Focus on building directly on peer viewpoints."
}
`;

        const completion = await getGroqChatCompletion([
            { role: 'system', content: 'You evaluate group discussion candidates rigorously in JSON.' },
            { role: 'user', content: prompt }
        ]);

        const raw = completion.choices[0]?.message?.content || '{}';
        const aiEval = safeParseJson(raw);

        // Sanitize output
        const finalEvaluation = {
            speakingTimeSeconds: spokenSecs,
            allottedTimeSeconds: allottedSecs,
            timeUtilizationPercent,
            wpm,
            fillerWordsCount: Math.max(localFillerCount, Number(aiEval.fillerWordsCount) || localFillerCount),
            topicRelevance: Number(aiEval.topicRelevance) || (candidateSpeech ? 70 : 10),
            sentiment: aiEval.sentiment || (candidateSpeech ? 'Positive & Confident' : 'Passive / Hesitant'),
            assignedRole: aiEval.assignedRole || (timeUtilizationPercent > 50 ? 'The Active Contributor' : 'The Passive Listener'),
            placementVerdict: (Number(aiEval.overallScore) || 7.2) >= 7.5 
                ? 'SHORTLISTED_FOR_HR' 
                : (Number(aiEval.overallScore) || 7.2) >= 5.5 
                    ? 'BORDERLINE_REVIEW' 
                    : 'NEEDS_REMEDIATION',
            scores: {
                timeScore: Number(aiEval.timeScore) || (timeUtilizationPercent >= 70 ? 8 : 4),
                speechScore: Number(aiEval.speechScore) || 7,
                contentScore: Number(aiEval.contentScore) || 7,
                gesturesScore: Number(aiEval.gesturesScore) || 7.5,
                overallScore: Number(aiEval.overallScore) || 7.2
            },
            strengths: Array.isArray(aiEval.strengths) ? aiEval.strengths : ['Communicated clearly', 'Maintained good composure'],
            improvements: Array.isArray(aiEval.improvements) ? aiEval.improvements : ['Expand on your examples', 'Engage more directly with counter-arguments'],
            summaryRemark: aiEval.summaryRemark || 'Good attempt. Continue practicing effective time management and structured points.'
        };

        res.status(200).json({
            success: true,
            evaluation: finalEvaluation
        });

    } catch (err) {
        console.error('Error during GD evaluation:', err);
        res.status(500).json({ success: false, message: 'Evaluation failed', error: err.message });
    }
});

// 5. POST /api/gd/save-session - Save GD Session Record to MongoDB with Placement Fields
router.post('/save-session', async (req, res) => {
    try {
        const { topic, category, contextBackground, participants, discussionTurns, mode, companyDrive, collegeRollNo, department } = req.body;
        
        if (!topic) {
            return res.status(400).json({ success: false, message: 'Topic is required' });
        }

        const newSession = new GDSession({
            topic,
            category: category || 'Tech & AI',
            companyDrive: companyDrive || 'General Campus Drive',
            collegeRollNo: collegeRollNo || 'N/A',
            department: department || 'Computer Science',
            contextBackground: contextBackground || '',
            mode: mode || 'solo_ai',
            participants: participants || [],
            discussionTurns: discussionTurns || [],
            status: 'completed'
        });

        const savedSession = await newSession.save();
        res.status(201).json({
            success: true,
            message: 'GD Session saved successfully',
            sessionId: savedSession._id,
            session: savedSession
        });
    } catch (err) {
        console.error('Error saving GD session:', err);
        res.status(500).json({ success: false, message: 'Failed to save session', error: err.message });
    }
});

// 6. GET /api/gd/session/:id - Fetch GD Session Details
router.get('/session/:id', async (req, res) => {
    try {
        const session = await GDSession.findById(req.params.id);
        if (!session) {
            return res.status(404).json({ success: false, message: 'Session not found' });
        }
        res.status(200).json({ success: true, session });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch session', error: err.message });
    }
});

// 7. GET /api/gd/user-history - Fetch User's GD History
router.get('/user-history', protect, async (req, res) => {
    try {
        const userId = req.user.id;
        const sessions = await GDSession.find({ 'participants.userId': userId })
            .sort({ createdAt: -1 })
            .limit(10);

        res.status(200).json({ success: true, count: sessions.length, sessions });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch user history', error: err.message });
    }
});

// 8. GET /api/gd/admin/batch-records - Fetch All GD Records for College Placement Cell
router.get('/admin/batch-records', async (req, res) => {
    try {
        const sessions = await GDSession.find()
            .sort({ createdAt: -1 })
            .limit(100);

        const records = [];
        sessions.forEach(sess => {
            const human = sess.participants.find(p => !p.isAI) || sess.participants[0];
            if (human) {
                records.push({
                    sessionId: sess._id,
                    topic: sess.topic,
                    category: sess.category,
                    companyDrive: sess.companyDrive || 'General Campus Drive',
                    collegeRollNo: human.collegeRollNo || sess.collegeRollNo || 'N/A',
                    department: human.department || sess.department || 'Computer Science',
                    candidateName: human.name,
                    timeUtilizationPercent: human.timeUtilizationPercent || 0,
                    speakingTimeSeconds: human.speakingTimeSeconds || 0,
                    wpm: human.metrics?.wpm || 0,
                    topicRelevance: human.metrics?.topicRelevance || 0,
                    overallScore: human.overallScore || 0,
                    assignedRole: human.assignedRole || 'The Active Contributor',
                    placementVerdict: human.placementVerdict || (human.overallScore >= 7.5 ? 'SHORTLISTED_FOR_HR' : human.overallScore >= 5.5 ? 'BORDERLINE_REVIEW' : 'NEEDS_REMEDIATION'),
                    date: sess.createdAt
                });
            }
        });

        res.status(200).json({ success: true, count: records.length, records });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch placement batch records', error: err.message });
    }
});

// 9. GET /api/gd/admin/export-csv - 1-Click Export of Batch Results for Visiting Company HRs
router.get('/admin/export-csv', async (req, res) => {
    try {
        const sessions = await GDSession.find().sort({ createdAt: -1 });
        
        let csv = 'Roll Number,Candidate Name,Department,Company Drive,GD Topic,Speaking Time (s),Time Utilized (%),WPM,Topic Relevance (%),Overall Score (out of 10),Assigned Role,Placement Verdict,Evaluation Date\n';

        sessions.forEach(sess => {
            const human = sess.participants.find(p => !p.isAI) || sess.participants[0];
            if (human) {
                const roll = `"${(human.collegeRollNo || sess.collegeRollNo || 'N/A').replace(/"/g, '""')}"`;
                const name = `"${(human.name || 'Candidate').replace(/"/g, '""')}"`;
                const dept = `"${(human.department || sess.department || 'Computer Science').replace(/"/g, '""')}"`;
                const drive = `"${(sess.companyDrive || 'General Campus Drive').replace(/"/g, '""')}"`;
                const topic = `"${(sess.topic || '').replace(/"/g, '""')}"`;
                const timeSec = human.speakingTimeSeconds || 0;
                const timeUtil = human.timeUtilizationPercent || 0;
                const wpm = human.metrics?.wpm || 0;
                const relevance = human.metrics?.topicRelevance || 0;
                const score = human.overallScore || 0;
                const role = `"${(human.assignedRole || 'The Active Contributor').replace(/"/g, '""')}"`;
                const verdict = human.placementVerdict || (score >= 7.5 ? 'SHORTLISTED_FOR_HR' : score >= 5.5 ? 'BORDERLINE_REVIEW' : 'NEEDS_REMEDIATION');
                const date = new Date(sess.createdAt).toISOString().split('T')[0];

                csv += `${roll},${name},${dept},${drive},${topic},${timeSec},${timeUtil}%,${wpm},${relevance}%,${score},${role},${verdict},${date}\n`;
            }
        });

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="Placement_Cell_GD_Batch_Results.csv"');
        res.status(200).send(csv);
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to generate CSV', error: err.message });
    }
});

module.exports = router;
