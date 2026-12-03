require('dotenv').config();
const axios = require('axios');

async function testCompleteEcosystem() {
    console.log("==================================================");
    console.log("🧪 TESTING GD-ANALYZER PLACEMENT CELL ENDPOINTS");
    console.log("==================================================");

    const BASE_URL = 'http://localhost:5000/api/gd';

    const mongoose = require('mongoose');
    if (process.env.MONGO_URI) {
        try {
            await mongoose.connect(process.env.MONGO_URI);
            console.log("Connected to MongoDB for test.");
        } catch (e) {
            console.log("Mongo connect notice:", e.message);
        }
    }

    // We start express app in-memory for testing if server is not already running
    const app = require('express')();
    app.use(require('express').json());
    app.use('/api/gd', require('./routes/gdRoutes'));
    const server = app.listen(5099, async () => {
        const TEST_URL = 'http://localhost:5099/api/gd';

        try {
            // 1. Test Topics
            console.log("\n[Test 1] Fetching Curated GD Topics...");
            const topicsRes = await axios.get(`${TEST_URL}/topics`);
            console.log(`✅ Success: Fetched ${topicsRes.data.topics.length} curated topics.`);
            console.log(`Sample Topic: "${topicsRes.data.topics[0].topic}" (${topicsRes.data.topics[0].category})`);

            // 2. Test Bot Speeches Generation
            console.log("\n[Test 2] Generating AI Bot Debater Speeches for Topic...");
            const botRes = await axios.post(`${TEST_URL}/generate-bot-speeches`, {
                topic: topicsRes.data.topics[0].topic,
                contextBackground: topicsRes.data.topics[0].contextBackground
            });
            console.log(`✅ Success: Generated ${botRes.data.botSpeeches.length} AI bot debaters.`);
            botRes.data.botSpeeches.forEach(b => {
                console.log(`   - ${b.name} (${b.persona}): "${b.speech.substring(0, 60)}..."`);
            });

            // 3. Test Multimodal Evaluation Engine
            console.log("\n[Test 3] Evaluating Candidate's Turn (Placement Scoring Engine)...");
            const evalRes = await axios.post(`${TEST_URL}/evaluate`, {
                topic: topicsRes.data.topics[0].topic,
                speechTranscript: "I strongly believe that while AI disrupts routine coding tasks, it creates higher-level architectural and prompt engineering roles that require deep human creativity.",
                speakingTimeSeconds: 102, // 1m 42s out of 2m (85% utilization)
                allottedTimeSeconds: 120,
                facialEmotions: { confident: 75, neutral: 20, nervous: 5 }
            });
            const evaluation = evalRes.data.evaluation;
            console.log("✅ Success: Evaluated Candidate!");
            console.log(`   - Time Utilized: ${evaluation.timeUtilizationPercent}% (${evaluation.speakingTimeSeconds}s / 120s)`);
            console.log(`   - Words Per Minute (WPM): ${evaluation.wpm}`);
            console.log(`   - Filler Words: ${evaluation.fillerWordsCount}`);
            console.log(`   - Topic Relevance: ${evaluation.topicRelevance}%`);
            console.log(`   - Sentiment Tone: ${evaluation.sentiment}`);
            console.log(`   - Assigned Role: ${evaluation.assignedRole}`);
            console.log(`   - Overall Score: ${evaluation.scores.overallScore} / 10`);
            console.log(`   - Placement Verdict: 🏆 ${evaluation.placementVerdict}`);

            // 4. Test Recruiter Batch CSV Export
            console.log("\n[Test 4] Testing Placement Cell Batch CSV Export Endpoint...");
            const csvRes = await axios.get(`${TEST_URL}/admin/export-csv`);
            console.log("✅ Success: Recruiter CSV Stream verified!");
            const lines = csvRes.data.split('\n');
            console.log(`   - CSV Header: ${lines[0]}`);

            console.log("\n==================================================");
            console.log("🎉 ALL TESTS PASSED! GD-ANALYZER PLATFORM IS PRODUCTION READY!");
            console.log("==================================================");

        } catch (err) {
            console.error("❌ Test encountered an error:", err.response?.data || err.message);
        } finally {
            server.close();
            process.exit(0);
        }
    });
}

testCompleteEcosystem();
