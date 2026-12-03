require('dotenv').config();
const Groq = require('groq-sdk');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function main() {
    try {
        console.log("Testing Groq API with key:", process.env.GROQ_API_KEY ? "Found" : "Not Found");
        const chatCompletion = await groq.chat.completions.create({
            messages: [{ role: 'user', content: 'Say hello world in valid JSON object like {"msg": "hello world"}' }],
            model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
            response_format: { type: "json_object" },
        });
        console.log("SUCCESS:");
        console.log(chatCompletion.choices[0]?.message?.content);
    } catch (err) {
        console.error("ERROR:");
        console.error(err);
    }
}

main();
