const Groq = require('groq-sdk');

const CANDIDATE_MODELS = [
    process.env.GROQ_MODEL,
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'allam-2-7b'
].filter(Boolean);

const MODELS_TO_TRY = [...new Set(CANDIDATE_MODELS)];

/**
 * Create or reuse a Groq client using the configured API key.
 */
function getGroqClient() {
    return new Groq({ apiKey: process.env.GROQ_API_KEY || 'dummy_key' });
}

/**
 * Execute Groq chat completions with automatic model fallback on missing models, rate limits, or 5xx errors.
 */
async function getGroqChatCompletion(messages, options = {}) {
    const groq = getGroqClient();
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
            console.warn(`Groq request with model "${model}" failed: ${err.message}`);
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

/**
 * Execute streaming Groq chat completion with model fallback for RTDS/SSE responses.
 */
async function getGroqChatCompletionStream(messages, options = {}) {
    const groq = getGroqClient();
    let lastError = null;

    for (const model of MODELS_TO_TRY) {
        try {
            const stream = await groq.chat.completions.create({
                messages,
                model,
                stream: true,
                ...options
            });
            return stream;
        } catch (err) {
            lastError = err;
            console.warn(`Groq stream request with model "${model}" failed: ${err.message}`);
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

/**
 * Safely parse JSON from an LLM response, stripping optional markdown code fences.
 */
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

module.exports = {
    getGroqChatCompletion,
    getGroqChatCompletionStream,
    safeParseJson
};
