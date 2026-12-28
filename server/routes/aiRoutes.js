const express = require('express');
const router = express.Router();
const axios = require('axios');
const Resume = require('../models/Resume');
const { protect } = require('../middleware/authMiddleware');
const { getGroqChatCompletion, getGroqChatCompletionStream, safeParseJson } = require('../utils/groqHelper');

router.use(protect);

// 1. Generate Interview Questions
router.post('/generate-questions', async (req, res) => {
    try {
        const { resumeId, interviewType, numQuestions, jobDescription, targetRole, companyPreset, difficultyPreset } = req.body;

        if (!resumeId) {
            return res.status(400).json({ message: 'Resume ID is required' });
        }

        // 1. Fetch the parsed resume text from the database
        const resume = await Resume.findById(resumeId);
        if (!resume) {
            return res.status(404).json({ message: 'Resume not found' });
        }

        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({ message: 'GROQ_API_KEY is not configured in .env' });
        }

        const resumeText = resume.resumeText;
        const typeStr = interviewType ? interviewType : 'general';
        const roleStr = targetRole ? targetRole : 'Software Engineer';
        const companyStr = companyPreset ? companyPreset : 'Standard Tech Company';
        const diffStr = difficultyPreset ? difficultyPreset : 'Balanced (30% Easy, 50% Medium, 20% Hard)';
        const count = numQuestions ? parseInt(numQuestions) : 5;
        const jdText = jobDescription ? `\nJob Description the candidate is applying for:\n"""\n${jobDescription}\n"""\nMake sure the questions evaluate skills explicitly mentioned in this JD.` : '';
        const cd = resume.candidateDetails || {};
        const candidateSummaryLines = [
            cd.fullName ? `Name: ${cd.fullName}` : '',
            cd.currentRole ? `Current Title: ${cd.currentRole}` : '',
            cd.experience ? `Experience: ${cd.experience}` : '',
            cd.education ? `Education: ${cd.education}` : '',
            cd.skills ? `Key Skills: ${cd.skills}` : ''
        ].filter(Boolean);
        const candidateMetaText = candidateSummaryLines.length > 0
            ? `\nVerified Candidate Profile:\n${candidateSummaryLines.join('\n')}\n`
            : '';

        // 2. Construct the prompt for the AI
        const prompt = `
You are an expert technical recruiter and interviewer at ${companyStr}.
I am going to provide you with the text extracted from a candidate's resume applying for the target role of "${roleStr}".
Based on their experience, skills, and background, generate exactly ${count} highly relevant interview questions.
The interview type is: ${typeStr}.
Company Style / Context: ${companyStr}.
Target Difficulty Breakdown: ${diffStr}.
${candidateMetaText}${jdText}
Ensure the questions strictly align with this target role and requested difficulty distribution (${diffStr}).

If the interview type is "Aptitude", you MUST make the questions multiple choice. For other types, you may choose to make them multiple choice or open-ended.
If a question is multiple choice, include an "options" array with exactly 4 string options, and a "correctAnswer" string containing the exact text of the correct option.

CRITICAL REQUIREMENT: In each question object, you MUST include a "difficulty" key with exact value of "Easy", "Medium", or "Hard", matching the difficulty mix.

Respond ONLY with a valid JSON object containing a single key "questions" which is an array of objects.
Each object should have "question" (string), "type" (string), "difficulty" ("Easy" | "Medium" | "Hard"). Optionally include "options" (array of 4 strings) and "correctAnswer" if it is a multiple-choice question.
Do not include markdown blocks like \`\`\`json or any other text before or after the JSON object.

Resume Text:
"""
${resumeText.substring(0, 5000)}
"""
        `;

        // 3. Call Groq with model fallback
        const chatCompletion = await getGroqChatCompletion([
            {
                role: 'system',
                content: 'You are a helpful assistant that strictly outputs JSON.'
            },
            {
                role: 'user',
                content: prompt,
            }
        ]);

        const textResponse = chatCompletion.choices[0]?.message?.content || "{}";
        
        // 4. Safely parse JSON
        let questionsData;
        try {
            questionsData = safeParseJson(textResponse);
        } catch (parseError) {
            console.error('Failed to parse AI response as JSON:', textResponse);
            return res.status(500).json({ message: 'AI returned an invalid format', raw: textResponse, error: parseError.message });
        }

        // Return the generated questions
        res.status(200).json({
            message: 'Questions generated successfully',
            questions: questionsData.questions || []
        });

    } catch (error) {
        console.error('Error generating questions:', error);
        res.status(500).json({ message: 'Server error during question generation', error: error.message });
    }
});

// 2. Evaluate Answer
router.post('/evaluate', async (req, res) => {
    try {
        const { question, answer } = req.body;
        
        if (!question || !answer) {
            return res.status(400).json({ message: 'Question and answer are required' });
        }
        
        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({ message: 'GROQ_API_KEY is not configured in .env' });
        }

        const prompt = `
You are a strict, objective, and professional technical interviewer.
The candidate was asked the following interview question:
"${question}"

The candidate answered:
"${answer}"

Evaluate the candidate's answer strictly based on accuracy, correctness, and completeness.
SCORING RULES:
- If the candidate's answer is INCORRECT, WRONG, OFF-TOPIC, NO ANSWER, or says "Time ran out" / "I don't know", you MUST give a low score between 0 and 3 out of 10.
- If the answer is PARTIALLY CORRECT or missing details, give a score between 4 and 6 out of 10.
- If the answer is ACCURATE, CORRECT, and WELL-EXPLAINED, give a score between 7 and 10 out of 10.

Provide:
1. "score": An integer number between 0 and 10 based strictly on the rules above.
2. "feedback": Constructive feedback (1-2 sentences explaining why it is correct or incorrect).
3. "followUpQuestion": A relevant follow-up question based on their answer.
4. "fillerWords": Count of filler words ("um", "uh", "like", "you know") used in the candidate's answer transcript (integer number, e.g. 0, 1, 2).

Respond ONLY with a valid JSON object containing keys: "score", "feedback", "followUpQuestion", "fillerWords".
`;

        const chatCompletion = await getGroqChatCompletion([
            {
                role: 'system',
                content: 'You are a helpful assistant that strictly outputs JSON.'
            },
            {
                role: 'user',
                content: prompt,
            }
        ]);

        const textResponse = chatCompletion.choices[0]?.message?.content || "{}";
        
        let evalData;
        try {
            evalData = safeParseJson(textResponse);
            // Sanitize score
            evalData.score = typeof evalData.score !== 'undefined' ? Number(evalData.score) : 0;
            if (isNaN(evalData.score)) evalData.score = 0;
            // Sanitize fillerWords to integer count
            if (Array.isArray(evalData.fillerWords)) {
                evalData.fillerWords = evalData.fillerWords.length;
            } else {
                evalData.fillerWords = typeof evalData.fillerWords === 'number' ? evalData.fillerWords : (parseInt(evalData.fillerWords) || 0);
            }
        } catch (parseError) {
            console.error('Failed to parse AI response as JSON:', textResponse);
            return res.status(500).json({ message: 'AI returned an invalid format', raw: textResponse, error: parseError.message });
        }

        res.status(200).json({
            evaluation: evalData
        });
    } catch (error) {
        console.error('Error evaluating answer:', error);
        res.status(500).json({ message: 'Server error during evaluation', error: error.message });
    }
});

// 2b. Real-Time SSE Streaming Evaluation (RTDS + LLM)
router.post('/evaluate-stream', async (req, res) => {
    try {
        const { question, answer } = req.body;
        if (!question || !answer) {
            return res.status(400).json({ message: 'Question and answer are required' });
        }
        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({ message: 'GROQ_API_KEY is not configured in .env' });
        }

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const prompt = `
You are a strict, objective, and professional technical interviewer.
Question: "${question}"
Candidate Answer: "${answer}"

Evaluate accuracy, correctness, and completeness strictly:
- 0-3 if incorrect/off-topic/"Time ran out"/"I don't know"
- 4-6 if partially correct
- 7-10 if accurate and well-explained

Respond ONLY with a valid JSON object containing: "score" (0-10 integer), "feedback" (1-2 sentences), "followUpQuestion" (string), "fillerWords" (integer).
`;

        const stream = await getGroqChatCompletionStream([
            { role: 'system', content: 'You are a helpful assistant that strictly outputs JSON.' },
            { role: 'user', content: prompt }
        ]);

        let fullText = '';
        for await (const chunk of stream) {
            const token = chunk.choices?.[0]?.delta?.content || '';
            if (token) {
                fullText += token;
                res.write(`data: ${JSON.stringify({ type: 'token', token })}\n\n`);
            }
        }

        let evalData = safeParseJson(fullText);
        evalData.score = typeof evalData.score !== 'undefined' ? Number(evalData.score) : 0;
        if (isNaN(evalData.score)) evalData.score = 0;
        evalData.fillerWords = Array.isArray(evalData.fillerWords)
            ? evalData.fillerWords.length
            : (parseInt(evalData.fillerWords, 10) || 0);

        res.write(`data: ${JSON.stringify({ type: 'done', evaluation: evalData })}\n\n`);
        res.end();
    } catch (error) {
        console.error('Streaming evaluation error:', error);
        if (!res.headersSent) {
            return res.status(500).json({ message: 'Streaming evaluation failed', error: error.message });
        }
        res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
        res.end();
    }
});

// 2c. YOLOv8 + MediaPipe Frame Proxy to Python AI Engine (optional microservice)
router.post('/proctor-frame', async (req, res) => {
    try {
        const { imageBase64 } = req.body;
        if (!imageBase64) {
            return res.status(400).json({ message: 'imageBase64 is required' });
        }
        if (!process.env.AI_ENGINE_URL && process.env.VERCEL) {
            return res.status(200).json({
                available: false,
                engine: 'browser-fallback',
                reason: 'Python AI engine not configured'
            });
        }
        const aiEngineBase = process.env.AI_ENGINE_URL || 'http://127.0.0.1:8000';
        const normalizedBase = aiEngineBase.endsWith('/') ? aiEngineBase : `${aiEngineBase}/`;
        const analyzeFrameUrl = new URL('analyze-frame', normalizedBase).toString();
        const response = await axios.post(analyzeFrameUrl, { imageBase64 }, { timeout: 2500 });
        return res.status(200).json(response.data);
    } catch (err) {
        return res.status(200).json({
            available: false,
            engine: 'browser-fallback',
            reason: err.code === 'ECONNREFUSED' ? 'Python AI engine offline' : err.message
        });
    }
});

// 3. AI Study & Career Improvement Plan Generator
router.post('/generate-study-plan', async (req, res) => {
    try {
        const { interviewHistory, userName } = req.body;

        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({ message: 'GROQ_API_KEY is not configured' });
        }

        const historySummary = (interviewHistory || []).slice(0, 5).map((h, i) => {
            return `Interview #${i+1}: Overall Score ${h.overallScore}%, Questions: ${(h.questions || []).map(q => `"${q.questionText}" (Score: ${q.score}/10, Fillers: ${q.fillerWords})`).join('; ')}`;
        }).join('\n');

        const prompt = `
You are an expert AI Career Coach and Tech Lead.
Candidate Name: ${userName || 'Candidate'}

Based on the candidate's recent mock interview history below, generate a personalized career improvement and study roadmap.
Interview Performance Summary:
"""
${historySummary || 'No past interview records yet.'}
"""

Provide:
1. "topStrengths": Array of 3 strings (e.g. ["Strong problem solving", "Clear communication", "Good technical domain knowledge"]).
2. "areasToImprove": Array of 3 strings (e.g. ["Reduce filler words", "Practice time complexity optimization", "Improve structured answers"]).
3. "weeklyRoadmap": Array of 4 objects for a 4-week study plan. Each object MUST be: { "week": 1, "focusTopic": "Data Structures & System Design", "actionItem": "Solve 5 LeetCode medium questions and review time complexity." }.
4. "overallAdvice": Encouraging summary advice string (2 sentences).

Respond ONLY with a valid JSON object with keys: "topStrengths", "areasToImprove", "weeklyRoadmap", "overallAdvice".
`;

        const chatCompletion = await getGroqChatCompletion([
            { role: 'system', content: 'You are a helpful career assistant that strictly outputs JSON.' },
            { role: 'user', content: prompt }
        ]);

        const textResponse = chatCompletion.choices[0]?.message?.content || "{}";
        let planData;
        try {
            planData = safeParseJson(textResponse);
        } catch (e) {
            return res.status(500).json({ message: 'Failed to parse AI study plan JSON', error: e.message });
        }

        res.status(200).json({ plan: planData });
    } catch (error) {
        console.error('Study plan error:', error);
        res.status(500).json({ message: 'Server error generating study plan', error: error.message });
    }
});

// 4. AI Code Evaluator for Practical/Coding Interviews
router.post('/evaluate-code', async (req, res) => {
    try {
        const { question, code, language } = req.body;

        if (!code || !code.trim()) {
            return res.status(400).json({ message: 'Code is required' });
        }

        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({ message: 'GROQ_API_KEY is not configured' });
        }

        const prompt = `
You are a Senior Principal Engineer evaluating code submitted by a candidate.
Question: "${question || 'Coding Problem'}"
Language: ${language || 'javascript'}

Candidate Code:
\`\`\`${language || 'javascript'}
${code}
\`\`\`

Evaluate the code strictly:
1. "score": Score out of 10 (number). If syntax error / broken logic, give 0-3. If partial, 4-6. If clean & optimal, 7-10.
2. "isCorrect": Boolean true/false whether logic is correct.
3. "timeComplexity": Big-O notation (e.g. "O(N)", "O(N^2)", "O(1)").
4. "feedback": Brief constructive review (2 sentences).
5. "improvedCode": Suggested optimized code snippet.

Respond ONLY with a valid JSON object containing keys: "score", "isCorrect", "timeComplexity", "feedback", "improvedCode".
`;

        const chatCompletion = await getGroqChatCompletion([
            { role: 'system', content: 'You are a helpful technical evaluator that strictly outputs JSON.' },
            { role: 'user', content: prompt }
        ]);

        const textResponse = chatCompletion.choices[0]?.message?.content || "{}";
        let codeEval;
        try {
            codeEval = safeParseJson(textResponse);
            codeEval.score = typeof codeEval.score !== 'undefined' ? Number(codeEval.score) : 0;
            if (isNaN(codeEval.score)) codeEval.score = 0;
        } catch (e) {
            return res.status(500).json({ message: 'Failed to parse AI code evaluation JSON', error: e.message });
        }

        res.status(200).json({ evaluation: codeEval });
    } catch (error) {
        console.error('Code evaluation error:', error);
        res.status(500).json({ message: 'Server error evaluating code', error: error.message });
    }
});

// 5. AI ATS Resume Scorecard Analyzer
router.post('/analyze-ats-resume', async (req, res) => {
    try {
        const { resumeId } = req.body;
        if (!resumeId) {
            return res.status(400).json({ message: 'Resume ID is required' });
        }

        const resume = await Resume.findById(resumeId);
        if (!resume) {
            return res.status(404).json({ message: 'Resume record not found' });
        }

        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({ message: 'GROQ_API_KEY is not configured' });
        }

        const prompt = `
You are an expert HR ATS (Applicant Tracking System) Scanner & Recruiter.
Analyze the following resume text extracted from candidate's PDF:
"""
${resume.resumeText.substring(0, 4000)}
"""

Evaluate the resume ATS readiness:
1. "atsScore": An integer score out of 100 representing how well formatted, keyword-rich, and strong the resume is for technical jobs.
2. "skillsExtracted": Array of 5-8 technical/soft skills detected in the resume text.
3. "missingKeywords": Array of 3-5 high-value industry keywords that should be added to boost ATS ranking.
4. "formattingCheck": String evaluation (e.g. "Clean ATS-Friendly Layout", "Good Technical Headers").
5. "summaryFeedback": Brief 2-sentence feedback summary of the resume strengths and areas for improvement.

Respond ONLY with a valid JSON object containing keys: "atsScore", "skillsExtracted", "missingKeywords", "formattingCheck", "summaryFeedback".
`;

        const chatCompletion = await getGroqChatCompletion([
            { role: 'system', content: 'You are an ATS scanner assistant that strictly outputs JSON.' },
            { role: 'user', content: prompt }
        ]);

        const textResponse = chatCompletion.choices[0]?.message?.content || "{}";
        let atsResult;
        try {
            atsResult = safeParseJson(textResponse);
            atsResult.atsScore = typeof atsResult.atsScore !== 'undefined' ? Number(atsResult.atsScore) : 82;
            if (isNaN(atsResult.atsScore)) atsResult.atsScore = 80;
        } catch (e) {
            return res.status(500).json({ message: 'Failed to parse ATS JSON', error: e.message });
        }

        res.status(200).json({ atsReport: atsResult });
    } catch (error) {
        console.error('ATS analyzer error:', error);
        res.status(500).json({ message: 'Server error analyzing resume ATS', error: error.message });
    }
});

module.exports = router;
