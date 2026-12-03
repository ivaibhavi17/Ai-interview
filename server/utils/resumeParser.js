const { getGroqChatCompletion, safeParseJson } = require('./groqHelper');

const ALLOWED_TARGET_ROLES = [
    'Frontend Developer',
    'Backend Developer',
    'Full Stack Engineer',
    'Data Analyst / AI Engineer',
    'HR & Soft Skills Specialist',
    'Software Engineer General'
];

const KNOWN_SKILLS = [
    'JavaScript', 'TypeScript', 'React', 'Next.js', 'Angular', 'Vue', 'HTML', 'CSS', 'Tailwind CSS',
    'Node.js', 'Express', 'Python', 'Django', 'Flask', 'FastAPI', 'Java', 'Spring Boot', 'C++', 'C#', '.NET',
    'Go', 'Rust', 'PHP', 'Laravel', 'SQL', 'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Firebase',
    'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Git', 'GitHub', 'REST API', 'GraphQL',
    'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'Pandas', 'NumPy', 'Data Analysis',
    'Power BI', 'Tableau', 'Excel', 'Agile', 'Scrum', 'Communication', 'Leadership', 'Problem Solving'
];

const HEADER_NOISE_WORDS = new Set([
    'resume', 'curriculum vitae', 'cv', 'bio', 'biodata', 'profile', 'portfolio', 'contact', 'summary'
]);

function cleanString(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function normalizeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim().replace(/[),.;]+$/, '');
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
}

function normalizeSkills(skills) {
    if (Array.isArray(skills)) {
        return [...new Set(skills.map((s) => cleanString(String(s))).filter(Boolean))].join(', ');
    }
    if (typeof skills === 'string') {
        return [...new Set(skills.split(',').map((s) => s.trim()).filter(Boolean))].join(', ');
    }
    return '';
}

function inferTargetRole(text, rawRole = '') {
    const combined = `${rawRole} ${text}`.toLowerCase();

    if (ALLOWED_TARGET_ROLES.includes(rawRole)) {
        return rawRole;
    }
    if (/\b(data analyst|data scientist|machine learning|deep learning|ai engineer|ml engineer|nlp|computer vision|pandas|tensorflow|pytorch)\b/i.test(combined)) {
        return 'Data Analyst / AI Engineer';
    }
    if (/\b(full[- ]?stack|mern|mean)\b/i.test(combined)) {
        return 'Full Stack Engineer';
    }
    const hasFrontend = /\b(frontend|front-end|react|angular|vue|next\.?js|ui developer)\b/i.test(combined);
    const hasBackend = /\b(backend|back-end|node\.?js|express|django|spring boot|fastapi|microservices)\b/i.test(combined);
    if (hasFrontend && hasBackend) {
        return 'Full Stack Engineer';
    }
    if (hasFrontend) {
        return 'Frontend Developer';
    }
    if (hasBackend) {
        return 'Backend Developer';
    }
    if (/\b(hr|human resources|talent acquisition|recruiter|people operations)\b/i.test(combined)) {
        return 'HR & Soft Skills Specialist';
    }
    return 'Software Engineer General';
}

function extractNameFromLines(lines, email) {
    for (const line of lines.slice(0, 8)) {
        const cleaned = line.replace(/[|•·]/g, ' ').replace(/\s+/g, ' ').trim();
        if (!cleaned || cleaned.length < 3 || cleaned.length > 50) continue;
        if (HEADER_NOISE_WORDS.has(cleaned.toLowerCase())) continue;
        if (/@|http|www\.|\d{5,}|linkedin|github/i.test(cleaned)) continue;

        const words = cleaned.split(' ').filter(Boolean);
        if (words.length >= 1 && words.length <= 4 && words.every((w) => /^[A-Za-z.'-]+$/.test(w))) {
            return cleaned;
        }
    }

    if (email) {
        const local = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim();
        if (local.length >= 3) {
            return local.replace(/\b\w/g, (ch) => ch.toUpperCase());
        }
    }
    return '';
}

function extractEducationFromLines(lines) {
    const degreePattern = /\b(b\.?\s?tech|b\.?\s?e\.?|m\.?\s?tech|m\.?\s?e\.?|b\.?\s?c\.?\s?a|m\.?\s?c\.?\s?a|b\.?\s?sc|m\.?\s?sc|m\.?\s?b\.?\s?a|ph\.?\s?d|bachelor|master|diploma|university|institute of technology|college)\b/i;
    for (let i = 0; i < lines.length; i += 1) {
        if (degreePattern.test(lines[i])) {
            const candidateLine = lines[i].trim();
            if (candidateLine.length >= 6 && candidateLine.length <= 140) {
                return candidateLine;
            }
        }
    }
    return '';
}

function extractExperience(resumeText) {
    const yearsMatch = resumeText.match(/(\d+(?:\.\d+)?\s*\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:experience|exp)?)/i);
    if (yearsMatch) {
        return yearsMatch[1].replace(/\s+/g, ' ').trim();
    }
    if (/\b(fresher|entry[- ]level|recent graduate|intern(?:ship)?)\b/i.test(resumeText)) {
        return 'Fresher / Entry-Level';
    }
    return '';
}

function extractLocation(lines) {
    const locationLine = lines.find((line) => /\b(india|usa|uk|canada|bengaluru|bangalore|mumbai|delhi|pune|hyderabad|chennai|ahmedabad|surat|noida|gurgaon|kolkata|remote)\b/i.test(line) && line.length <= 80);
    if (!locationLine) return '';
    const match = locationLine.match(/([A-Za-z\s]+,\s*[A-Za-z\s]+(?:,\s*[A-Za-z\s]+)?)/);
    if (match) return match[1].trim();
    const cityMatch = locationLine.match(/\b(Bengaluru|Bangalore|Mumbai|Delhi|New Delhi|Pune|Hyderabad|Chennai|Ahmedabad|Surat|Noida|Gurgaon|Gurugram|Kolkata|Jaipur|Indore|Remote)\b/i);
    return cityMatch ? cityMatch[1] : '';
}

/**
 * Deterministic regex & keyword fallback extractor for resume text.
 */
function extractCandidateDetailsFallback(resumeText) {
    const text = cleanString(resumeText);
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const email = emailMatch ? emailMatch[0].toLowerCase() : '';

    const phoneMatch = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/);
    let phone = '';
    if (phoneMatch) {
        const digits = phoneMatch[0].replace(/\D/g, '');
        if (digits.length >= 10 && digits.length <= 13) {
            phone = phoneMatch[0].trim();
        }
    }

    const linkedinMatch = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i);
    const githubMatch = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i);

    const fullName = extractNameFromLines(lines, email);
    const location = extractLocation(lines);
    const education = extractEducationFromLines(lines);
    const experience = extractExperience(text);

    const textLower = text.toLowerCase();
    const matchedSkills = KNOWN_SKILLS.filter((skill) => {
        const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(textLower);
    });

    const suggestedRole = inferTargetRole(text);

    return {
        fullName,
        email,
        phone,
        location,
        currentRole: '',
        experience,
        education,
        skills: matchedSkills.slice(0, 15).join(', '),
        linkedin: linkedinMatch ? normalizeUrl(linkedinMatch[0]) : '',
        github: githubMatch ? normalizeUrl(githubMatch[0]) : '',
        summary: '',
        suggestedRole
    };
}

/**
 * Extract structured candidate details from resume text using Groq AI with regex fallback.
 */
async function extractCandidateDetails(resumeText) {
    const fallback = extractCandidateDetailsFallback(resumeText);

    if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'dummy_key') {
        return { candidateDetails: fallback, extractionSource: 'regex' };
    }

    try {
        const prompt = `
You are an expert HR resume parser. Extract structured candidate information from the resume text below.
Return ONLY a valid JSON object with these exact keys (use "" if not found, never invent details):
- "fullName": Candidate's full name (string)
- "email": Primary email address (string)
- "phone": Primary phone number (string)
- "location": City, State or Country (string)
- "currentRole": Most recent job title or headline, e.g. "Full Stack Developer" or "CS Student" (string)
- "experience": Total experience summary, e.g. "2+ years" or "Fresher (Internships)" (string)
- "education": Highest/most recent degree and institution, e.g. "B.Tech in Computer Science, XYZ University" (string)
- "skills": Array of up to 15 key technical & soft skills found in the resume (array of strings)
- "linkedin": LinkedIn profile URL if present (string)
- "github": GitHub profile URL if present (string)
- "summary": Concise 1-2 sentence candidate summary based on the resume (string)
- "suggestedRole": MUST be one of these exact strings: ${JSON.stringify(ALLOWED_TARGET_ROLES)}

Resume Text:
"""
${resumeText.substring(0, 4500)}
"""
`;

        const completion = await getGroqChatCompletion([
            { role: 'system', content: 'You are a precise resume parser that strictly outputs valid JSON.' },
            { role: 'user', content: prompt }
        ], { temperature: 0.1 });

        const rawContent = completion.choices[0]?.message?.content || '{}';
        const parsed = safeParseJson(rawContent);

        const aiSkills = normalizeSkills(parsed.skills);
        const merged = {
            fullName: cleanString(parsed.fullName) || fallback.fullName,
            email: (cleanString(parsed.email) || fallback.email).toLowerCase(),
            phone: cleanString(parsed.phone) || fallback.phone,
            location: cleanString(parsed.location) || fallback.location,
            currentRole: cleanString(parsed.currentRole) || fallback.currentRole,
            experience: cleanString(parsed.experience) || fallback.experience,
            education: cleanString(parsed.education) || fallback.education,
            skills: aiSkills || fallback.skills,
            linkedin: normalizeUrl(parsed.linkedin) || fallback.linkedin,
            github: normalizeUrl(parsed.github) || fallback.github,
            summary: cleanString(parsed.summary) || fallback.summary,
            suggestedRole: inferTargetRole(resumeText, cleanString(parsed.suggestedRole))
        };

        return { candidateDetails: merged, extractionSource: 'ai' };
    } catch (err) {
        console.warn('AI candidate extraction failed, falling back to regex parser:', err.message);
        return { candidateDetails: fallback, extractionSource: 'regex' };
    }
}

module.exports = {
    ALLOWED_TARGET_ROLES,
    extractCandidateDetails,
    extractCandidateDetailsFallback
};
