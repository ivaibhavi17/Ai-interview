import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
    FileText, UploadCloud, CheckCircle2, Sparkles, ArrowLeft, ArrowRight,
    Briefcase, Target, Building2, Sliders, ListOrdered, FileCode2,
    User, Mail, Phone, MapPin, GraduationCap, Clock, Link2, Code2, Wrench,
    Loader2, RotateCcw, Award, AlertTriangle, Lightbulb
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { apiUrl, authHeaders } from '../config/api';
import './ResumeUpload.css';

const EMPTY_CANDIDATE_DETAILS = {
    fullName: '',
    email: '',
    phone: '',
    location: '',
    currentRole: '',
    experience: '',
    education: '',
    skills: '',
    linkedin: '',
    github: '',
    summary: ''
};

const TARGET_ROLE_OPTIONS = [
    'Frontend Developer',
    'Backend Developer',
    'Full Stack Engineer',
    'Data Analyst / AI Engineer',
    'HR & Soft Skills Specialist',
    'Software Engineer General'
];

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function isSupportedResumeFile(file) {
    if (!file) return false;
    const name = (file.name || '').toLowerCase();
    return (
        file.type === 'application/pdf' ||
        file.type === DOCX_MIME ||
        name.endsWith('.pdf') ||
        name.endsWith('.docx')
    );
}

function ResumeUpload() {
    const [file, setFile] = useState(null);
    const [uploadedResumeId, setUploadedResumeId] = useState('');
    const [error, setError] = useState('');
    const [isParsingResume, setIsParsingResume] = useState(false);
    const [autoFillInfo, setAutoFillInfo] = useState(null); // { source: 'ai'|'regex', fileType?: 'pdf'|'docx', atsScore?: number }
    const [roleAutoDetected, setRoleAutoDetected] = useState(false);
    const [syncToProfile, setSyncToProfile] = useState(true);
    const [loadingState, setLoadingState] = useState(''); // '', 'uploading', 'generating'

    const [candidateDetails, setCandidateDetails] = useState(EMPTY_CANDIDATE_DETAILS);
    const [interviewType, setInterviewType] = useState('Technical');
    const [targetRole, setTargetRole] = useState('Full Stack Engineer');
    const [companyPreset, setCompanyPreset] = useState('Standard Tech Company');
    const [difficultyPreset, setDifficultyPreset] = useState('Balanced (30% Easy, 50% Medium, 20% Hard)');
    const [numQuestions, setNumQuestions] = useState(5);
    const [jobDescription, setJobDescription] = useState('');
    const [atsReport, setAtsReport] = useState(null);
    const [aiAtsFeedback, setAiAtsFeedback] = useState(null);
    const [runningDeepAts, setRunningDeepAts] = useState(false);
    const navigate = useNavigate();

    const handleCandidateFieldChange = (field, value) => {
        setCandidateDetails((prev) => ({
            ...prev,
            [field]: value
        }));
    };

    const handleClearCandidateDetails = () => {
        setCandidateDetails(EMPTY_CANDIDATE_DETAILS);
        setAutoFillInfo(null);
        setRoleAutoDetected(false);
    };

    const uploadAndParseResume = async (selectedFile) => {
        const token = localStorage.getItem('token');
        const user = JSON.parse(localStorage.getItem('user') || 'null');
        if (!token || !user || !(user.id || user._id)) {
            setError('Please login first.');
            navigate('/login');
            return null;
        }

        const formData = new FormData();
        formData.append('resume', selectedFile);
        formData.append('userId', user.id || user._id);

        setIsParsingResume(true);
        setAutoFillInfo(null);
        setRoleAutoDetected(false);
        setAiAtsFeedback(null);

        try {
            const uploadRes = await axios.post(apiUrl('/api/resume/upload'), formData, {
                headers: authHeaders({ 'Content-Type': 'multipart/form-data' })
            });

            const { resumeId, fileType, candidateDetails: extracted, extractionSource, atsAnalysis } = uploadRes.data;
            setUploadedResumeId(resumeId);
            localStorage.setItem('resumeId', resumeId);

            if (extracted) {
                setCandidateDetails({
                    fullName: extracted.fullName || '',
                    email: extracted.email || '',
                    phone: extracted.phone || '',
                    location: extracted.location || '',
                    currentRole: extracted.currentRole || '',
                    experience: extracted.experience || '',
                    education: extracted.education || '',
                    skills: extracted.skills || '',
                    linkedin: extracted.linkedin || '',
                    github: extracted.github || '',
                    summary: extracted.summary || ''
                });

                if (extracted.suggestedRole && TARGET_ROLE_OPTIONS.includes(extracted.suggestedRole)) {
                    setTargetRole(extracted.suggestedRole);
                    setRoleAutoDetected(true);
                }

                setAutoFillInfo({
                    source: extractionSource || 'ai',
                    fileType: fileType || 'pdf',
                    atsScore: atsAnalysis?.atsScore
                });
            }

            if (atsAnalysis) {
                setAtsReport(atsAnalysis);
            }

            return resumeId;
        } catch (err) {
            console.error('Resume auto-parse error:', err);
            if (err.response?.status === 401) {
                navigate('/login');
                return null;
            }
            const serverMsg = err.response?.data?.message;
            const serverErr = err.response?.data?.error;
            const fullError = serverMsg && serverErr ? `${serverMsg}: ${serverErr}` : (serverMsg || serverErr || 'Failed to parse resume. Please try again.');
            setError(fullError);
            setUploadedResumeId('');
            return null;
        } finally {
            setIsParsingResume(false);
        }
    };

    const handleRunDeepAiAts = async () => {
        if (!uploadedResumeId || runningDeepAts) return;
        setRunningDeepAts(true);
        try {
            const atsRes = await axios.post(
                apiUrl('/api/ai/analyze-ats-resume'),
                { resumeId: uploadedResumeId },
                { headers: authHeaders() }
            );
            if (atsRes.data?.atsReport) {
                setAiAtsFeedback(atsRes.data.atsReport);
            }
        } catch (err) {
            console.warn('Deep AI ATS scan failed:', err);
        } finally {
            setRunningDeepAts(false);
        }
    };

    const handleFileChange = async (e) => {
        const selected = e.target.files[0];
        if (!selected) return;

        if (!isSupportedResumeFile(selected)) {
            setError('Please upload a PDF or DOCX resume file only.');
            setFile(null);
            setUploadedResumeId('');
            return;
        }

        if (selected.size === 0) {
            setError('The selected resume file is empty (0 bytes). Please choose a valid PDF or DOCX resume.');
            setFile(null);
            setUploadedResumeId('');
            return;
        }

        if (selected.size > 5 * 1024 * 1024) {
            setError('File size exceeds 5MB limit. Please upload a smaller resume.');
            setFile(null);
            setUploadedResumeId('');
            return;
        }

        setError('');
        setFile(selected);
        setAtsReport(null);
        setAiAtsFeedback(null);
        setUploadedResumeId('');

        await uploadAndParseResume(selected);
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        setError('');

        if (!file) {
            setError('Please select a PDF or DOCX resume first.');
            return;
        }

        const token = localStorage.getItem('token');
        const user = JSON.parse(localStorage.getItem('user') || 'null');
        if (!token || !user || !(user.id || user._id)) {
            setError('Please login first.');
            navigate('/login');
            return;
        }

        try {
            let resumeId = uploadedResumeId;

            if (!resumeId) {
                setLoadingState('uploading');
                resumeId = await uploadAndParseResume(file);
                if (!resumeId) {
                    setLoadingState('');
                    return;
                }
            }

            try {
                const saveRes = await axios.put(
                    apiUrl(`/api/resume/${resumeId}/candidate-details`),
                    {
                        candidateDetails: {
                            ...candidateDetails,
                            suggestedRole: targetRole
                        },
                        syncToProfile
                    },
                    { headers: authHeaders() }
                );
                if (saveRes.data?.syncedUser) {
                    localStorage.setItem('user', JSON.stringify(saveRes.data.syncedUser));
                }
            } catch (saveErr) {
                console.warn('Could not save edited candidate details, continuing:', saveErr);
            }

            // Fetch AI ATS Report in background/step if not already fetched
            if (!aiAtsFeedback) {
                try {
                    const atsRes = await axios.post(
                        apiUrl('/api/ai/analyze-ats-resume'),
                        { resumeId },
                        { headers: authHeaders() }
                    );
                    setAiAtsFeedback(atsRes.data.atsReport);
                } catch (atsErr) {
                    console.warn('ATS analysis failed, proceeding to questions', atsErr);
                }
            }

            // Generate AI Questions
            setLoadingState('generating');
            const aiRes = await axios.post(
                apiUrl('/api/ai/generate-questions'),
                {
                    resumeId,
                    interviewType,
                    targetRole,
                    companyPreset,
                    difficultyPreset,
                    numQuestions,
                    jobDescription
                },
                { headers: authHeaders() }
            );

            const questions = aiRes.data.questions;
            localStorage.setItem('interviewQuestions', JSON.stringify(questions));

            setLoadingState('');
            navigate('/interview');
        } catch (err) {
            console.error(err);
            const serverMsg = err.response?.data?.message;
            const serverErr = err.response?.data?.error;
            const fullError = serverMsg && serverErr ? `${serverMsg}: ${serverErr}` : (serverMsg || serverErr || 'Something went wrong. Please try again.');
            setError(fullError);
            setLoadingState('');
        }
    };

    const isLoading = loadingState !== '' || isParsingResume;
    const displayAtsScore = typeof aiAtsFeedback?.atsScore === 'number'
        ? aiAtsFeedback.atsScore
        : atsReport?.atsScore;
    const atsTone = (displayAtsScore || 0) >= 80 ? 'good' : (displayAtsScore || 0) >= 60 ? 'mid' : 'low';

    return (
        <div className="upload-shell">
            <AnimatedBackground />
            <div className="upload-ambient-glow" />

            <header className="dash-header glass-header">
                <div className="dash-brand">
                    <Sparkles size={20} color="#a855f7" />
                    AI Resume &amp; Interview Studio
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <ThemeToggleButton />
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="dash-logout-btn dash-nav-btn"
                        style={{ width: 'auto', padding: '0 1rem', borderColor: 'rgba(129, 140, 248, 0.55)', background: 'rgba(99, 102, 241, 0.22)' }}
                        disabled={isLoading}
                    >
                        <ArrowLeft size={15} color="#a5b4fc" /> Back to Dashboard
                    </button>
                </div>
            </header>

            <main className="upload-main">
                <div className="upload-card">
                    <div className="upload-badge">
                        <Sparkles size={13} color="#a855f7" />
                        ATS 2.0 &amp; Auto-Fill Resume Engine
                    </div>
                    <div className="upload-icon-wrap">
                        <FileText size={32} color="#c084fc" />
                    </div>
                    <h2 className="upload-title">Upload Your Resume</h2>
                    <p className="upload-sub">
                        Drop your PDF or DOCX resume here. We will auto-fill your candidate details, compute your live ATS scorecard, and generate tailored interview questions.
                    </p>

                    {error && <div className="upload-error">{error}</div>}

                    <form onSubmit={handleUpload}>
                        <div className={`upload-dropzone ${file ? 'active' : ''}`}>
                            <input
                                type="file"
                                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                onChange={handleFileChange}
                                disabled={isLoading}
                            />
                            <div className="dropzone-content">
                                <div className="dropzone-icon-circle">
                                    {isParsingResume ? <Loader2 size={26} className="spin-icon" /> : <UploadCloud size={26} />}
                                </div>
                                <div className="dropzone-text">
                                    {isParsingResume
                                        ? 'Scanning resume & computing ATS scorecard...'
                                        : file
                                            ? 'Drop another PDF or DOCX to replace'
                                            : 'Click or drag PDF / DOCX here to upload & auto-fill'}
                                </div>
                                <div className="dropzone-hint">PDF &amp; DOCX supported • Maximum file size 5MB</div>
                            </div>
                        </div>

                        {file && (
                            <div className="file-selected">
                                <CheckCircle2 size={18} />
                                <span>{file.name}</span>
                                <span style={{ opacity: 0.75, fontSize: '0.82rem' }}>
                                    ({(file.size / 1024).toFixed(1)} KB)
                                </span>
                                {isParsingResume && (
                                    <span className="autofill-pill parsing">Parsing...</span>
                                )}
                                {!isParsingResume && autoFillInfo && (
                                    <span className="autofill-pill">
                                        <Sparkles size={12} />
                                        {autoFillInfo.source === 'ai' ? 'Auto-filled by AI' : 'Auto-filled'}
                                    </span>
                                )}
                                {!isParsingResume && typeof displayAtsScore === 'number' && (
                                    <span className="autofill-pill ats">
                                        ATS {displayAtsScore}%
                                    </span>
                                )}
                            </div>
                        )}

                        {/* Live ATS Scorecard Card */}
                        {!isParsingResume && atsReport && (
                            <div className="ats-scorecard-panel">
                                <div className="ats-scorecard-header">
                                    <div className="ats-score-meta">
                                        <div className={`ats-score-badge tone-${atsTone}`}>
                                            <Award size={18} />
                                            <span>{displayAtsScore}/100</span>
                                        </div>
                                        <div>
                                            <h3 className="ats-score-title">Live ATS Resume Scorecard</h3>
                                            <p className="ats-score-sub">
                                                {atsReport.wordCount || 0} words parsed
                                                {autoFillInfo?.fileType ? ` • ${autoFillInfo.fileType.toUpperCase()}` : ''}
                                                {aiAtsFeedback?.formattingCheck ? ` • ${aiAtsFeedback.formattingCheck}` : ''}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        className="ats-deep-scan-btn"
                                        onClick={handleRunDeepAiAts}
                                        disabled={runningDeepAts || !uploadedResumeId}
                                    >
                                        {runningDeepAts ? <Loader2 size={14} className="spin-icon" /> : <Sparkles size={14} />}
                                        {runningDeepAts ? 'Scanning...' : aiAtsFeedback ? 'Refresh AI ATS Scan' : 'Deep AI ATS Scan'}
                                    </button>
                                </div>

                                <div className="ats-progress-track">
                                    <div
                                        className={`ats-progress-fill tone-${atsTone}`}
                                        style={{ width: `${Math.min(100, Math.max(0, displayAtsScore || 0))}%` }}
                                    />
                                </div>

                                {aiAtsFeedback?.summaryFeedback && (
                                    <p className="ats-ai-summary">{aiAtsFeedback.summaryFeedback}</p>
                                )}

                                <div className="ats-keywords-grid">
                                    <div className="ats-kw-box">
                                        <div className="ats-kw-heading found">
                                            <CheckCircle2 size={14} /> Found Keywords ({(aiAtsFeedback?.skillsExtracted || atsReport.foundKeywords || []).length})
                                        </div>
                                        <div className="ats-kw-chips">
                                            {(aiAtsFeedback?.skillsExtracted || atsReport.foundKeywords || []).slice(0, 12).map((kw, idx) => (
                                                <span key={idx} className="ats-chip found">{kw}</span>
                                            ))}
                                            {(aiAtsFeedback?.skillsExtracted || atsReport.foundKeywords || []).length === 0 && (
                                                <span className="ats-empty-note">No standard keywords detected yet.</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="ats-kw-box">
                                        <div className="ats-kw-heading missing">
                                            <AlertTriangle size={14} /> Missing High-Value Keywords
                                        </div>
                                        <div className="ats-kw-chips">
                                            {(aiAtsFeedback?.missingKeywords || atsReport.missingKeywords || []).map((kw, idx) => (
                                                <span key={idx} className="ats-chip missing">{kw}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {Array.isArray(atsReport.suggestions) && atsReport.suggestions.length > 0 && (
                                    <div className="ats-suggestions-box">
                                        <div className="ats-kw-heading tip">
                                            <Lightbulb size={14} /> Improvement Tips
                                        </div>
                                        <ul>
                                            {atsReport.suggestions.map((tip, i) => (
                                                <li key={i}>{tip}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Candidate Details Section (Auto-Filled on Resume Upload) */}
                        <div className={`candidate-details-section ${autoFillInfo ? 'autofilled' : ''}`}>
                            <div className="section-header-row">
                                <div className="section-heading">
                                    <User size={17} color="#c084fc" />
                                    <span>Candidate Details</span>
                                    {autoFillInfo && (
                                        <span className="section-badge">Auto-filled from Resume</span>
                                    )}
                                </div>
                                {(autoFillInfo || Object.values(candidateDetails).some(Boolean)) && (
                                    <button
                                        type="button"
                                        className="clear-details-btn"
                                        onClick={handleClearCandidateDetails}
                                        disabled={isLoading}
                                    >
                                        <RotateCcw size={13} /> Clear
                                    </button>
                                )}
                            </div>

                            <div className="upload-form-grid" style={{ marginTop: '0.75rem' }}>
                                <div className="upload-field-group">
                                    <label htmlFor="candidateName" className="upload-label">
                                        <User size={15} color="#a5b4fc" /> Full Name
                                    </label>
                                    <input
                                        id="candidateName"
                                        type="text"
                                        value={candidateDetails.fullName}
                                        onChange={(e) => handleCandidateFieldChange('fullName', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="Auto-fills from resume"
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="candidateEmail" className="upload-label">
                                        <Mail size={15} color="#38bdf8" /> Email Address
                                    </label>
                                    <input
                                        id="candidateEmail"
                                        type="email"
                                        value={candidateDetails.email}
                                        onChange={(e) => handleCandidateFieldChange('email', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="Auto-fills from resume"
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="candidatePhone" className="upload-label">
                                        <Phone size={15} color="#34d399" /> Phone Number
                                    </label>
                                    <input
                                        id="candidatePhone"
                                        type="text"
                                        value={candidateDetails.phone}
                                        onChange={(e) => handleCandidateFieldChange('phone', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="Auto-fills from resume"
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="candidateLocation" className="upload-label">
                                        <MapPin size={15} color="#f472b6" /> Location
                                    </label>
                                    <input
                                        id="candidateLocation"
                                        type="text"
                                        value={candidateDetails.location}
                                        onChange={(e) => handleCandidateFieldChange('location', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="City, Country"
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="candidateCurrentRole" className="upload-label">
                                        <Briefcase size={15} color="#818cf8" /> Current / Recent Role
                                    </label>
                                    <input
                                        id="candidateCurrentRole"
                                        type="text"
                                        value={candidateDetails.currentRole}
                                        onChange={(e) => handleCandidateFieldChange('currentRole', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="e.g. Software Developer"
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="candidateExperience" className="upload-label">
                                        <Clock size={15} color="#fbbf24" /> Experience
                                    </label>
                                    <input
                                        id="candidateExperience"
                                        type="text"
                                        value={candidateDetails.experience}
                                        onChange={(e) => handleCandidateFieldChange('experience', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="e.g. 2+ years / Fresher"
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group upload-field-full">
                                    <label htmlFor="candidateEducation" className="upload-label">
                                        <GraduationCap size={15} color="#c084fc" /> Education
                                    </label>
                                    <input
                                        id="candidateEducation"
                                        type="text"
                                        value={candidateDetails.education}
                                        onChange={(e) => handleCandidateFieldChange('education', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="Degree, College / University"
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="candidateLinkedin" className="upload-label">
                                        <Link2 size={15} color="#38bdf8" /> LinkedIn URL
                                    </label>
                                    <input
                                        id="candidateLinkedin"
                                        type="text"
                                        value={candidateDetails.linkedin}
                                        onChange={(e) => handleCandidateFieldChange('linkedin', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="https://linkedin.com/in/..."
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="candidateGithub" className="upload-label">
                                        <Code2 size={15} color="#94a3b8" /> GitHub URL
                                    </label>
                                    <input
                                        id="candidateGithub"
                                        type="text"
                                        value={candidateDetails.github}
                                        onChange={(e) => handleCandidateFieldChange('github', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="https://github.com/..."
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group upload-field-full">
                                    <label htmlFor="candidateSkills" className="upload-label">
                                        <Wrench size={15} color="#34d399" /> Key Skills
                                    </label>
                                    <input
                                        id="candidateSkills"
                                        type="text"
                                        value={candidateDetails.skills}
                                        onChange={(e) => handleCandidateFieldChange('skills', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="React, Node.js, Python, SQL..."
                                        className="upload-input-field"
                                    />
                                </div>

                                <div className="upload-field-group upload-field-full">
                                    <label htmlFor="candidateSummary" className="upload-label">
                                        <FileText size={15} color="#a5b4fc" /> Profile Summary
                                    </label>
                                    <textarea
                                        id="candidateSummary"
                                        value={candidateDetails.summary}
                                        onChange={(e) => handleCandidateFieldChange('summary', e.target.value)}
                                        disabled={isLoading}
                                        placeholder="Brief summary extracted from your resume..."
                                        className="upload-input-field"
                                        rows={2}
                                    />
                                </div>
                            </div>

                            <label className="sync-profile-checkbox">
                                <input
                                    type="checkbox"
                                    checked={syncToProfile}
                                    onChange={(e) => setSyncToProfile(e.target.checked)}
                                    disabled={isLoading}
                                />
                                <span>Also sync these candidate details to My Profile &amp; Public Portfolio</span>
                            </label>
                        </div>

                        {/* Interview Configuration */}
                        <div className="interview-config-section">
                            <div className="section-header-row">
                                <div className="section-heading">
                                    <Sliders size={17} color="#818cf8" />
                                    <span>Interview Setup</span>
                                </div>
                            </div>

                            <div className="upload-form-grid" style={{ marginTop: '0.75rem' }}>
                                <div className="upload-field-group">
                                    <label htmlFor="interviewType" className="upload-label">
                                        <Briefcase size={15} color="#818cf8" /> Select Interview Type
                                    </label>
                                    <select
                                        id="interviewType"
                                        value={interviewType}
                                        onChange={(e) => setInterviewType(e.target.value)}
                                        disabled={isLoading}
                                        className="upload-input-field"
                                    >
                                        <option value="HR">HR Interview</option>
                                        <option value="Technical">Technical Interview</option>
                                        <option value="Practical">Practical / Coding</option>
                                        <option value="Aptitude">Aptitude</option>
                                        <option value="GD">Group Discussion</option>
                                    </select>
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="targetRole" className="upload-label">
                                        <Target size={15} color="#38bdf8" /> Target Role
                                        {roleAutoDetected && <span className="inline-auto-tag">Auto-detected</span>}
                                    </label>
                                    <select
                                        id="targetRole"
                                        value={targetRole}
                                        onChange={(e) => {
                                            setTargetRole(e.target.value);
                                            setRoleAutoDetected(false);
                                        }}
                                        disabled={isLoading}
                                        className="upload-input-field"
                                    >
                                        {TARGET_ROLE_OPTIONS.map((role) => (
                                            <option key={role} value={role}>
                                                {role}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="companyPreset" className="upload-label">
                                        <Building2 size={15} color="#c084fc" /> Target Company Track
                                    </label>
                                    <select
                                        id="companyPreset"
                                        value={companyPreset}
                                        onChange={(e) => setCompanyPreset(e.target.value)}
                                        disabled={isLoading}
                                        className="upload-input-field"
                                    >
                                        <option value="Google FAANG Track (Algorithms & System Design)">Google FAANG Track (Algorithms &amp; System Design)</option>
                                        <option value="Amazon Leadership Track (14 Principles & STAR Method)">Amazon Leadership Track (14 Principles &amp; STAR)</option>
                                        <option value="Microsoft Architecture Track (Clean Code & Systems)">Microsoft Track (Architecture &amp; Clean Code)</option>
                                        <option value="High-Growth Fast Startup (Full-Stack Agility)">Fast Startup Track (Agile Scenarios)</option>
                                        <option value="Standard Tech Company">Standard Tech Company</option>
                                    </select>
                                </div>

                                <div className="upload-field-group">
                                    <label htmlFor="difficultyPreset" className="upload-label">
                                        <Sliders size={15} color="#34d399" /> Difficulty Ratio (Easy / Med / Hard)
                                    </label>
                                    <select
                                        id="difficultyPreset"
                                        value={difficultyPreset}
                                        onChange={(e) => setDifficultyPreset(e.target.value)}
                                        disabled={isLoading}
                                        className="upload-input-field"
                                    >
                                        <option value="Balanced (30% Easy, 50% Medium, 20% Hard)">Balanced (30% Easy, 50% Medium, 20% Hard)</option>
                                        <option value="Beginner Focus (60% Easy, 30% Medium, 10% Hard)">Beginner Focus (60% Easy, 30% Medium, 10% Hard)</option>
                                        <option value="FAANG Level Challenge (10% Easy, 40% Medium, 50% Hard)">FAANG Level Challenge (10% Easy, 40% Medium, 50% Hard)</option>
                                        <option value="Equal Split (33% Easy, 34% Medium, 33% Hard)">Equal Split (33% Easy, 34% Medium, 33% Hard)</option>
                                    </select>
                                </div>

                                <div className="upload-field-group upload-field-full">
                                    <label htmlFor="numQuestions" className="upload-label">
                                        <ListOrdered size={15} color="#fbbf24" /> Number of Questions
                                    </label>
                                    <select
                                        id="numQuestions"
                                        value={numQuestions}
                                        onChange={(e) => setNumQuestions(Number(e.target.value))}
                                        disabled={isLoading}
                                        className="upload-input-field"
                                    >
                                        <option value={3}>3 Questions (Quick)</option>
                                        <option value={5}>5 Questions (Standard)</option>
                                        <option value={10}>10 Questions (Long)</option>
                                        <option value={15}>15 Questions (Thorough)</option>
                                        <option value={20}>20 Questions (Extensive)</option>
                                        <option value={25}>25 Questions</option>
                                        <option value={30}>30 Questions</option>
                                        <option value={40}>40 Questions</option>
                                        <option value={50}>50 Questions (Max)</option>
                                    </select>
                                </div>

                                <div className="upload-field-group upload-field-full">
                                    <label htmlFor="jobDescription" className="upload-label">
                                        <FileCode2 size={15} color="#a5b4fc" /> Job Description (Optional)
                                    </label>
                                    <textarea
                                        id="jobDescription"
                                        value={jobDescription}
                                        onChange={(e) => setJobDescription(e.target.value)}
                                        disabled={isLoading}
                                        placeholder="Paste the job description here to get tailored questions..."
                                        className="upload-input-field"
                                        rows={3}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="upload-actions">
                            <button
                                type="submit"
                                className="upload-btn"
                                disabled={isLoading || !file}
                            >
                                {isLoading ? (
                                    <div className="spinner" />
                                ) : (
                                    <Sparkles size={18} />
                                )}
                                <span>
                                    {isParsingResume
                                        ? 'Auto-filling Candidate Details...'
                                        : loadingState === 'uploading'
                                            ? 'Analyzing Resume...'
                                            : loadingState === 'generating'
                                                ? 'AI is generating questions...'
                                                : 'Generate Interview'}
                                </span>
                                {!isLoading && <ArrowRight size={18} />}
                            </button>
                        </div>
                    </form>
                </div>
            </main>
        </div>
    );
}

export default ResumeUpload;
