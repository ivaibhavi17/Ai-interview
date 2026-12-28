import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Award, Clock, CheckCircle2, AlertTriangle, ArrowLeft, Download,
    MessageSquare, Activity, Smile, BarChart2, Share2, Sparkles, ChevronRight, User, Shield, Play
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import ThemeToggleButton from '../components/ThemeToggleButton';
import './GDSimulator.css';
import './GDReport.css';

// Default Sample Report Data for direct page visits
const SAMPLE_GD_DATA = {
    isSample: true,
    topic: "Will Artificial Intelligence Create More Opportunities Than It Destroys?",
    category: "Tech & AI",
    companyDrive: "TCS NQT Campus Placement Drive",
    collegeRollNo: "21CS042",
    department: "Computer Science & Engineering",
    candidateName: "Vaibhavi Makwana",
    date: new Date().toISOString(),
    evaluation: {
        timeUtilizationPercent: 85,
        speakingTimeSeconds: 102,
        allottedTimeSeconds: 120,
        wpm: 138,
        fillerWordsCount: 2,
        topicRelevance: 84,
        sentiment: "Positive & Confident",
        assignedRole: "The Active Contributor",
        placementVerdict: "SHORTLISTED_FOR_HR",
        scores: {
            timeScore: 9.0,
            speechScore: 8.5,
            contentScore: 8.4,
            gesturesScore: 8.0,
            overallScore: 8.5
        },
        strengths: [
            "Optimal speaking pace at 138 WPM (Within target 120-150 range)",
            "High 2-minute time slot utilization (85% speaking airtime)",
            "Clear, structured logical flow with constructive debate tone"
        ],
        improvements: [
            "Support theoretical arguments with real-world industry case studies",
            "Engage more directly by building on counter-debater points"
        ],
        summaryRemark: "Excellent communication and time discipline. Strong candidate for on-campus corporate recruitment rounds."
    }
};

function GDReport() {
    const navigate = useNavigate();
    const reportRef = useRef(null);
    const [reportData, setReportData] = useState(() => {
        try {
            const stored = localStorage.getItem('currentGDEvaluation');
            if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed && parsed.evaluation) {
                    return parsed;
                }
            }
        } catch (e) {
            console.warn('Failed to parse GD report data from storage, using sample:', e);
        }
        return SAMPLE_GD_DATA;
    });

    const handleDownloadPDF = () => {
        window.print();
    };

    const activeData = reportData || SAMPLE_GD_DATA;
    const { evaluation, topic, category, candidateName, date, companyDrive, collegeRollNo, department, isSample } = activeData;
    const scores = evaluation?.scores || {};
    const overallScore = Number(scores.overallScore || evaluation?.overallScore || 8.0).toFixed(1);
    const verdict = evaluation?.placementVerdict || (Number(overallScore) >= 7.5 ? 'SHORTLISTED_FOR_HR' : Number(overallScore) >= 5.5 ? 'BORDERLINE_REVIEW' : 'NEEDS_REMEDIATION');

    return (
        <div className="gdr-shell">
            <AnimatedBackground />

            {/* Top Navigation */}
            <header className="gd-header" style={{ position: 'relative', zIndex: 30 }}>
                <button onClick={() => navigate('/gd-arena')} className="gd-category-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <ArrowLeft size={16} /> Back to GD Arena
                </button>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <ThemeToggleButton />
                    <button onClick={() => navigate('/dashboard')} className="gd-category-pill">
                        Dashboard
                    </button>
                    <button onClick={handleDownloadPDF} className="gd-btn-speak" style={{ padding: '0.5rem 1.25rem', fontSize: '0.88rem' }}>
                        <Download size={16} />
                        <span>Print / Save PDF</span>
                    </button>
                </div>
            </header>

            {/* Sample Notice Banner if directly opened */}
            {isSample && (
                <div style={{
                    background: 'linear-gradient(90deg, rgba(99, 102, 241, 0.25), rgba(56, 189, 248, 0.25))',
                    borderBottom: '1px solid rgba(99, 102, 241, 0.4)',
                    padding: '0.65rem 1.5rem', textAlign: 'center', fontSize: '0.88rem', color: '#e0e7ff',
                    position: 'relative', zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem'
                }}>
                    <Sparkles size={16} color="#38bdf8" />
                    <span>Displaying Sample Placement GD Report. To evaluate your real live performance, enter the GD Arena.</span>
                    <button 
                        onClick={() => navigate('/gd-arena')}
                        className="gd-category-pill active"
                        style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                        <Play size={12} /> Enter Live Arena
                    </button>
                </div>
            )}

            <main className="gdr-container" ref={reportRef} style={{ position: 'relative', zIndex: 20 }}>
                {/* Official College Placement Cell Header Strip */}
                <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.85))',
                    border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '14px',
                    padding: '1.25rem 1.75rem', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem'
                }}>
                    <div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Shield size={14} color="#38bdf8" /> College Training & Placement Cell Evaluation
                        </div>
                        <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#38bdf8', marginTop: '0.2rem' }}>
                            {companyDrive || 'TCS NQT Campus Placement Drive'}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.88rem', color: '#cbd5e1' }}>
                        <div>Roll Number: <strong style={{ color: '#f8fafc' }}>{collegeRollNo || '21CS042'}</strong></div>
                        <div>Department: <strong style={{ color: '#a5b4fc' }}>{department || 'Computer Science & Engineering'}</strong></div>
                    </div>
                </div>

                {/* Placement Shortlist Verdict Banner */}
                <div style={{
                    borderRadius: '16px', padding: '1.25rem 1.75rem', marginBottom: '1.5rem',
                    background: verdict === 'SHORTLISTED_FOR_HR'
                        ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(5, 150, 105, 0.15))'
                        : verdict === 'BORDERLINE_REVIEW'
                            ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(217, 119, 6, 0.15))'
                            : 'linear-gradient(135deg, rgba(239, 68, 68, 0.25), rgba(220, 38, 38, 0.15))',
                    border: verdict === 'SHORTLISTED_FOR_HR'
                        ? '1px solid rgba(16, 185, 129, 0.5)'
                        : verdict === 'BORDERLINE_REVIEW'
                            ? '1px solid rgba(245, 158, 11, 0.5)'
                            : '1px solid rgba(239, 68, 68, 0.5)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        <div style={{
                            width: '44px', height: '44px', borderRadius: '50%',
                            background: verdict === 'SHORTLISTED_FOR_HR' ? 'rgba(16, 185, 129, 0.3)' : verdict === 'BORDERLINE_REVIEW' ? 'rgba(245, 158, 11, 0.3)' : 'rgba(239, 68, 68, 0.3)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            {verdict === 'SHORTLISTED_FOR_HR' ? <Award size={24} color="#34d399" /> : verdict === 'BORDERLINE_REVIEW' ? <AlertTriangle size={24} color="#fbbf24" /> : <Shield size={24} color="#f87171" />}
                        </div>
                        <div>
                            <div style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: '700', color: verdict === 'SHORTLISTED_FOR_HR' ? '#34d399' : verdict === 'BORDERLINE_REVIEW' ? '#fbbf24' : '#f87171' }}>
                                Placement Cell Verdict:
                            </div>
                            <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#f8fafc' }}>
                                {verdict === 'SHORTLISTED_FOR_HR'
                                    ? '✅ SHORTLISTED FOR CORPORATE HR ROUND'
                                    : verdict === 'BORDERLINE_REVIEW'
                                        ? '⚠️ BORDERLINE — UNDER T&P CELL REVIEW'
                                        : '❌ REQUIRES REMEDIATION / SOFT-SKILLS TRAINING'}
                            </div>
                        </div>
                    </div>
                    <div style={{ fontSize: '0.85rem', color: '#cbd5e1', maxWidth: '380px' }}>
                        {verdict === 'SHORTLISTED_FOR_HR'
                            ? 'Candidate meets campus recruitment benchmarks: high 2-min slot utilization, structured arguments, and low filler words.'
                            : verdict === 'BORDERLINE_REVIEW'
                                ? 'Demonstrates good content, but needs more speaking slot time discipline or pace calibration before company drive.'
                                : 'Candidate spoke under 40% of slot time or had high pause counts. Recommended for placement cell remedial practice.'}
                    </div>
                </div>

                {/* Executive Score Hero Banner */}
                <div className="gdr-hero-card">
                    <div style={{ flex: 1, minWidth: '300px' }}>
                        <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                            <span className="gd-role-tag" style={{ fontSize: '0.8rem', padding: '0.25rem 0.75rem' }}>
                                {category || 'Tech & AI'}
                            </span>
                            <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                                Assessed on {new Date(date).toLocaleDateString()}
                            </span>
                        </div>
                        <h1 style={{ fontSize: '1.85rem', fontWeight: '800', margin: '0 0 0.85rem 0', lineHeight: '1.3' }}>
                            {topic}
                        </h1>
                        <p style={{ color: '#cbd5e1', fontSize: '0.95rem', lineHeight: '1.6', margin: '0 0 1.25rem 0' }}>
                            Candidate: <strong style={{ color: '#f8fafc' }}>{candidateName}</strong> | Assigned Role: <strong style={{ color: '#38bdf8' }}>{evaluation?.assignedRole || 'The Active Contributor'}</strong>
                        </p>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(99, 102, 241, 0.15)', border: '1px solid rgba(99, 102, 241, 0.3)', padding: '0.45rem 1rem', borderRadius: '10px', fontSize: '0.88rem', color: '#a5b4fc' }}>
                            <Sparkles size={16} />
                            <span>{evaluation?.summaryRemark}</span>
                        </div>
                    </div>

                    {/* Circular Score Badge */}
                    <div style={{ textAlign: 'center' }}>
                        <div className="gdr-score-circle">
                            <span style={{ fontSize: '2.5rem', fontWeight: '900', color: '#f8fafc', lineHeight: 1 }}>{overallScore}</span>
                            <span style={{ fontSize: '0.8rem', color: '#a5b4fc', textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: '0.25rem' }}>out of 10</span>
                        </div>
                        <div style={{ marginTop: '0.75rem', fontWeight: '700', color: '#34d399', fontSize: '0.92rem' }}>
                            Placement GD Rating
                        </div>
                    </div>
                </div>

                {/* 5-Dimensional Metrics Grid (As per Project Definition Document) */}
                <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <BarChart2 size={22} color="#6366f1" /> Key Evaluation Dimensions
                </h3>

                <div className="gdr-metric-grid">
                    {/* Metric 1: Time Utilization */}
                    <div className="gdr-metric-card">
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: '700' }}>Time Utilized</span>
                                <Clock size={18} color="#10b981" />
                            </div>
                            <div style={{ fontSize: '1.75rem', fontWeight: '800', color: '#f8fafc' }}>
                                {evaluation?.timeUtilizationPercent}%
                            </div>
                            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                                Spoke {Math.floor(evaluation?.speakingTimeSeconds / 60)}m {evaluation?.speakingTimeSeconds % 60}s out of 2m slot.
                            </p>
                        </div>
                        <div className="gd-meter-track" style={{ marginTop: '0.75rem' }}>
                            <div className="gd-meter-fill" style={{ width: `${evaluation?.timeUtilizationPercent}%` }} />
                        </div>
                    </div>

                    {/* Metric 2: Speech Quality & Fluency */}
                    <div className="gdr-metric-card">
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: '700' }}>Speech Fluency</span>
                                <Activity size={18} color="#38bdf8" />
                            </div>
                            <div style={{ fontSize: '1.75rem', fontWeight: '800', color: '#f8fafc' }}>
                                {evaluation?.wpm} <span style={{ fontSize: '0.9rem', color: '#94a3b8' }}>WPM</span>
                            </div>
                            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                                Pacing: {evaluation?.wpm >= 120 && evaluation?.wpm <= 160 ? 'Optimal (120-150)' : 'Acceptable'} | Fillers: {evaluation?.fillerWordsCount} words
                            </p>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: '600', marginTop: '0.75rem' }}>
                            Score: {scores.speechScore || 7.5}/10
                        </div>
                    </div>

                    {/* Metric 3: Topic Relevance */}
                    <div className="gdr-metric-card">
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: '700' }}>Topic Relevance</span>
                                <CheckCircle2 size={18} color="#a855f7" />
                            </div>
                            <div style={{ fontSize: '1.75rem', fontWeight: '800', color: '#f8fafc' }}>
                                {evaluation?.topicRelevance}%
                            </div>
                            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                                Semantic alignment with discussion statement.
                            </p>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#a855f7', fontWeight: '600', marginTop: '0.75rem' }}>
                            Content Quality: {scores.contentScore || 8.0}/10
                        </div>
                    </div>

                    {/* Metric 4: Sentiment & Tone */}
                    <div className="gdr-metric-card">
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: '700' }}>Sentiment & Tone</span>
                                <Smile size={18} color="#f59e0b" />
                            </div>
                            <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#f8fafc' }}>
                                {evaluation?.sentiment}
                            </div>
                            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                                Non-combative, collaborative team dynamics.
                            </p>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: '600', marginTop: '0.75rem' }}>
                            Teamwork Alignment: High
                        </div>
                    </div>
                </div>

                {/* Qualitative Feedback Panels */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                    {/* Strengths */}
                    <div className="gdr-feedback-panel" style={{ borderLeft: '4px solid #10b981' }}>
                        <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#34d399', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <CheckCircle2 size={18} /> Observed Strengths
                        </h4>
                        <ul className="gdr-bullet-list">
                            {(evaluation?.strengths || ['Good voice clarity', 'Maintained composure throughout discussion']).map((s, idx) => (
                                <li key={idx} className="gdr-bullet-item">
                                    <span style={{ color: '#10b981', fontWeight: 'bold' }}>✓</span>
                                    <span>{s}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Areas for Improvement */}
                    <div className="gdr-feedback-panel" style={{ borderLeft: '4px solid #f59e0b' }}>
                        <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#fbbf24', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <AlertTriangle size={18} /> Actionable Improvements
                        </h4>
                        <ul className="gdr-bullet-list">
                            {(evaluation?.improvements || ['Support points with more real-world statistics', 'Engage more directly with counter-arguments']).map((imp, idx) => (
                                <li key={idx} className="gdr-bullet-item">
                                    <span style={{ color: '#f59e0b', fontWeight: 'bold' }}>→</span>
                                    <span>{imp}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* What Candidate Said in this GD */}
                {evaluation?.speechTranscript && (
                    <div className="gdr-feedback-panel">
                        <h4 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#cbd5e1', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <MessageSquare size={18} color="#38bdf8" /> Transcribed Candidate Statement
                        </h4>
                        <div style={{ background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '12px', padding: '1.25rem', fontStyle: 'italic', color: '#e2e8f0', fontSize: '0.92rem', lineHeight: '1.6' }}>
                            "{evaluation.speechTranscript}"
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

export default GDReport;
