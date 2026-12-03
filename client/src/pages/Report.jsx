import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, PlayCircle, CheckCircle, Award, Download, Zap, MessageSquare, ShieldCheck, ShieldAlert } from 'lucide-react';
import CertificateModal from '../components/CertificateModal';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { apiUrl, authHeaders } from '../config/api';
import './Report.css';

function Report() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCertModal, setShowCertModal] = useState(false);
  const reportRef = useRef(null);
  const videoRef = useRef(null);

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const res = await axios.get(apiUrl(`/api/interview/${id}`), {
          headers: authHeaders()
        });
        setReport(res.data);
      } catch (error) {
        console.error('Error fetching report:', error);
        alert('Failed to load report or unauthorized.');
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [id, navigate]);

  const handleDownloadPDF = () => {
    window.print();
  };

  if (loading) return <div className="report-shell" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: 'var(--text-h)' }}>Loading your detailed report...</div>;
  if (!report) return null;

  // Calculate analytics
  const questions = report.questions || [];
  const answeredQuestions = questions.filter(q => {
    const ans = (q.userAnswer || '').trim().toLowerCase();
    return ans && ans !== 'question skipped by candidate.' && ans !== 'time ran out. no answer provided.';
  });
  const totalFillers = questions.reduce((acc, q) => acc + (q.fillerWords || 0), 0);
  const validWpms = questions.map(q => q.wpm).filter(w => w && w > 0);
  const avgWpm = validWpms.length > 0
    ? Math.round(validWpms.reduce((a, b) => a + b, 0) / validWpms.length)
    : (answeredQuestions.length > 0 ? 130 : 0);

  // Communication score based on fillers and answered ratio
  const answerRatio = questions.length > 0 ? (answeredQuestions.length / questions.length) : 0;
  const commScore = answeredQuestions.length > 0
    ? Math.round(Math.max(50, 100 - (totalFillers * 5)) * answerRatio)
    : 0;
  
  // Tech score based on question scores (include 0 scores) or report overallScore
  const scoresArr = questions.map(q => q.score).filter(s => typeof s === 'number' && !isNaN(s));
  const avgScoreNum = scoresArr.length > 0
    ? (scoresArr.reduce((a, b) => a + b, 0) / scoresArr.length) * 10
    : (typeof report.overallScore === 'number' ? report.overallScore : 0);
  const techScore = Math.round(avgScoreNum);
  const displayScore = typeof report.overallScore === 'number' ? report.overallScore : techScore;

  const seekToQuestion = (seconds) => {
    if (videoRef.current) {
      videoRef.current.currentTime = seconds;
      videoRef.current.play();
    }
  };

  return (
    <div className="report-shell">
      <header className="dash-header glass-header">
        <div className="dash-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Award size={24} color="#10b981" />
          AI Interview Report & Analysis
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {displayScore >= 0 && (
            <button 
              onClick={() => setShowCertModal(true)} 
              className="dash-logout-btn"
              style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}
            >
              <ShieldCheck size={16} /> Claim Official Certificate
            </button>
          )}
          <button 
            onClick={handleDownloadPDF} 
            className="dash-logout-btn"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}
          >
            <Download size={16} /> Download PDF Report
          </button>
          <ThemeToggleButton />
          <button onClick={() => navigate('/dashboard')} className="dash-logout-btn">
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
        </div>
      </header>

      {showCertModal && (
        <CertificateModal 
          candidateName={report.userId?.name || JSON.parse(localStorage.getItem('user'))?.name || 'Candidate'}
          score={displayScore}
          date={report.createdAt}
          onClose={() => setShowCertModal(false)}
        />
      )}

      <main className="report-main" ref={reportRef}>
        {/* Overall Score Card */}
        <div className="report-score-card glass-panel stagger-1">
          <h1 className="report-score-title">Overall Candidate Score</h1>
          <div className="report-score-circle">
            <svg viewBox="0 0 36 36" className="circular-chart green">
              <path className="circle-bg"
                d="M18 2.0845
                  a 15.9155 15.9155 0 0 1 0 31.831
                  a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path className="circle"
                strokeDasharray={`${displayScore}, 100`}
                d="M18 2.0845
                  a 15.9155 15.9155 0 0 1 0 31.831
                  a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <text x="18" y="20.35" className="percentage">{displayScore}%</text>
            </svg>
          </div>
          <p className="report-date">Conducted on: {new Date(report.createdAt).toLocaleString()}</p>
        </div>

        {/* ML Hiring & Salary Predictor Widget */}
        {report.mlPrediction && (
          <div className="glass-panel stagger-1" style={{
            marginBottom: '2rem', padding: '1.75rem', borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(99, 102, 241, 0.1))',
            border: '1px solid rgba(16, 185, 129, 0.3)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <span style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  🤖 ML Predictive Analytics Engine
                </span>
                <h2 style={{ margin: '0.25rem 0 0 0', fontSize: '1.35rem', fontWeight: '800' }}>
                  Candidate Market Fit & Salary Bracket
                </h2>
              </div>

              <span style={{
                padding: '0.4rem 1rem', borderRadius: '99px', fontWeight: '800', fontSize: '0.85rem',
                background: 'rgba(34, 197, 94, 0.2)', color: report.mlPrediction.tierColor || '#4ade80',
                border: `1px solid ${report.mlPrediction.tierColor || '#4ade80'}`
              }}>
                {report.mlPrediction.readinessTier}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginTop: '1.25rem' }}>
              <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem 1.25rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>Predicted Hiring Match</div>
                <div style={{ fontSize: '2rem', fontWeight: '800', color: '#4ade80', margin: '0.2rem 0' }}>
                  {report.mlPrediction.hiringProbability}% Match
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>Product Tech Companies</div>
              </div>

              <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem 1.25rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>Estimated Salary Bracket</div>
                <div style={{ fontSize: '1.15rem', fontWeight: '700', color: '#fbbf24', margin: '0.4rem 0' }}>
                  {report.mlPrediction.salaryRangeFormatted}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>Based on current skill evaluation</div>
              </div>
            </div>

            <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', gap: '2rem', flexWrap: 'wrap', fontSize: '0.88rem' }}>
              <div><strong>Top Strength:</strong> {report.mlPrediction.topStrength}</div>
              <div><strong>Growth Focus:</strong> {report.mlPrediction.keyImprovementArea}</div>
            </div>
          </div>
        )}

        {/* Skill Analytics Breakdown */}
        <div className="glass-panel stagger-1" style={{ marginBottom: '2rem', padding: '1.5rem 2rem' }}>
          <h2 className="report-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.25rem' }}>
            <Zap size={20} color="#6366f1" /> Skill & Performance Analytics
          </h2>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginTop: '1rem' }}>
            <div style={{ background: 'rgba(99, 102, 241, 0.08)', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
              <div style={{ fontSize: '0.85rem', color: '#6366f1', fontWeight: '600' }}>Technical Accuracy</div>
              <div style={{ fontSize: '1.8rem', fontWeight: '700', margin: '0.2rem 0' }}>{techScore}%</div>
              <div style={{ width: '100%', background: 'rgba(0,0,0,0.1)', height: '6px', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ width: `${techScore}%`, background: '#6366f1', height: '100%' }}></div>
              </div>
            </div>

            <div style={{ background: 'rgba(16, 185, 129, 0.08)', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
              <div style={{ fontSize: '0.85rem', color: '#10b981', fontWeight: '600' }}>Communication Clarity</div>
              <div style={{ fontSize: '1.8rem', fontWeight: '700', margin: '0.2rem 0' }}>{commScore}%</div>
              <div style={{ width: '100%', background: 'rgba(0,0,0,0.1)', height: '6px', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ width: `${commScore}%`, background: '#10b981', height: '100%' }}></div>
              </div>
            </div>

            <div style={{ background: 'rgba(245, 158, 11, 0.08)', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
              <div style={{ fontSize: '0.85rem', color: '#f59e0b', fontWeight: '600' }}>Speech Pace (Average)</div>
              <div style={{ fontSize: '1.8rem', fontWeight: '700', margin: '0.2rem 0' }}>{avgWpm} <span style={{ fontSize: '0.9rem', fontWeight: '500' }}>WPM</span></div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>Optimal: 120-150 WPM</div>
            </div>

            <div style={{ background: 'rgba(239, 68, 68, 0.08)', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
              <div style={{ fontSize: '0.85rem', color: '#ef4444', fontWeight: '600' }}>Filler Words Count</div>
              <div style={{ fontSize: '1.8rem', fontWeight: '700', margin: '0.2rem 0' }}>{totalFillers}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>{totalFillers < 3 ? 'Excellent fluency!' : 'Try reducing um/uh usage'}</div>
            </div>
          </div>
        </div>

        {/* Proctoring & Integrity Summary */}
        <div className="glass-panel stagger-1" style={{ marginBottom: '2rem', padding: '1.5rem 2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <h2 className="report-section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.25rem' }}>
              {(report.proctoring?.integrityScore ?? 100) >= 85 ? <ShieldCheck size={20} color="#10b981" /> : <ShieldAlert size={20} color="#f59e0b" />}
              Proctoring &amp; Interview Integrity
            </h2>
            <span style={{
              padding: '0.35rem 0.9rem', borderRadius: '9999px', fontWeight: '800', fontSize: '0.88rem',
              background: (report.proctoring?.integrityScore ?? 100) >= 85 ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
              color: (report.proctoring?.integrityScore ?? 100) >= 85 ? '#10b981' : '#f59e0b',
              border: `1px solid ${(report.proctoring?.integrityScore ?? 100) >= 85 ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`
            }}>
              Integrity Score: {report.proctoring?.integrityScore ?? 100}%
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
            <div style={{ padding: '0.85rem 1rem', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>Eye Contact</div>
              <div style={{ fontSize: '1.4rem', fontWeight: '700', color: (report.proctoring?.eyeContactScore ?? 100) >= 70 ? '#10b981' : '#f59e0b' }}>
                {report.proctoring?.eyeContactScore ?? 100}%
              </div>
            </div>
            <div style={{ padding: '0.85rem 1rem', borderRadius: '10px', background: 'rgba(99, 102, 241, 0.08)', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>Tab Switches</div>
              <div style={{ fontSize: '1.4rem', fontWeight: '700', color: (report.proctoring?.tabSwitches || 0) > 0 ? '#f59e0b' : '#10b981' }}>
                {report.proctoring?.tabSwitches || 0}
              </div>
            </div>
            <div style={{ padding: '0.85rem 1rem', borderRadius: '10px', background: 'rgba(168, 85, 247, 0.08)', border: '1px solid rgba(168, 85, 247, 0.2)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>Face Missing Alerts</div>
              <div style={{ fontSize: '1.4rem', fontWeight: '700', color: (report.proctoring?.faceMissingAlerts || 0) > 0 ? '#f59e0b' : '#10b981' }}>
                {report.proctoring?.faceMissingAlerts || 0}
              </div>
            </div>
            <div style={{ padding: '0.85rem 1rem', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>Phone / Multi-Person</div>
              <div style={{ fontSize: '1.4rem', fontWeight: '700', color: ((report.proctoring?.phoneDetections || 0) + (report.proctoring?.multiPersonAlerts || 0)) > 0 ? '#ef4444' : '#10b981' }}>
                {report.proctoring?.phoneDetections || 0} / {report.proctoring?.multiPersonAlerts || 0}
              </div>
            </div>
            <div style={{ padding: '0.85rem 1rem', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>Status</div>
              <div style={{ fontSize: '1rem', fontWeight: '700', marginTop: '0.2rem', color: 'var(--text-h)' }}>
                {(report.proctoring?.integrityScore ?? 100) >= 85 ? 'Verified Clean Session' : 'Proctoring Flags Raised'}
              </div>
            </div>
          </div>
        </div>

        {report.fullVideoUrl && (
          <div className="report-full-video-card glass-panel stagger-1" style={{ marginBottom: '2rem', padding: '1.5rem', textAlign: 'center' }}>
            <h2 className="report-section-title">Full Interview Recording</h2>
            <div className="video-wrapper" style={{ marginTop: '1rem' }}>
              <video 
                ref={videoRef}
                src={report.fullVideoUrl} 
                controls 
                className="report-video"
                preload="metadata"
                style={{ maxHeight: '420px', borderRadius: '12px' }}
              />
            </div>
            {/* Question Timeline Markers */}
            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1rem' }}>
              {questions.map((_, qIdx) => (
                <button
                  key={qIdx}
                  onClick={() => seekToQuestion(qIdx * 60)}
                  className="dash-logout-btn"
                  style={{ fontSize: '0.78rem', padding: '0.3rem 0.75rem', borderRadius: '20px', background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8', borderColor: 'rgba(99, 102, 241, 0.3)' }}
                >
                  <PlayCircle size={14} /> Jump to Q{qIdx + 1}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Question Breakdown */}
        <div className="report-questions stagger-2">
          <h2 className="report-section-title">Detailed Question Evaluation</h2>
          
          {questions.map((q, idx) => (
            <div key={q._id || idx} className="report-q-card glass-panel" style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="q-title"><span className="q-number">Q{idx + 1}:</span> {q.questionText}</h3>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  {q.isFollowUp && (
                    <span style={{
                      padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '700',
                      background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid rgba(168, 85, 247, 0.4)'
                    }}>
                      Follow-Up
                    </span>
                  )}
                  {q.difficulty && (
                    <span style={{ 
                      padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '700',
                      background: q.difficulty === 'Easy' ? 'rgba(16, 185, 129, 0.2)' : q.difficulty === 'Hard' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                      color: q.difficulty === 'Easy' ? '#10b981' : q.difficulty === 'Hard' ? '#ef4444' : '#f59e0b',
                      border: `1px solid ${q.difficulty === 'Easy' ? 'rgba(16, 185, 129, 0.4)' : q.difficulty === 'Hard' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`
                    }}>
                      {q.difficulty}
                    </span>
                  )}
                  {q.score !== undefined && (
                    <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '0.3rem 0.8rem', borderRadius: '20px', fontWeight: '700', fontSize: '0.9rem' }}>
                      Score: {q.score}/10
                    </div>
                  )}
                </div>
              </div>
              
              <div className="q-content-grid" style={{ marginTop: '1rem' }}>
                <div className="q-text-content">
                  <div className="q-answer-box">
                    <strong>Your Response Transcript:</strong>
                    <p>{q.userAnswer}</p>
                  </div>

                  <div className="q-feedback-box" style={{ marginTop: '1rem' }}>
                    <strong><CheckCircle size={16} style={{display:'inline', verticalAlign:'text-bottom', marginRight:'4px'}}/> AI Recruiter Feedback:</strong>
                    <p>{q.feedback}</p>
                  </div>

                  {q.followUpQuestion && (
                    <div style={{ marginTop: '1rem', padding: '0.75rem 1rem', background: 'rgba(99, 102, 241, 0.08)', borderRadius: '8px', borderLeft: '4px solid #6366f1' }}>
                      <strong style={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.9rem' }}>
                        <MessageSquare size={15} /> AI Follow-Up Cross Question:
                      </strong>
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.92rem', fontStyle: 'italic' }}>{q.followUpQuestion}</p>
                    </div>
                  )}

                  <div style={{ marginTop: '0.75rem', display: 'flex', gap: '1rem', fontSize: '0.85rem', flexWrap: 'wrap' }}>
                    {q.fillerWords !== undefined && (
                      <span style={{ color: q.fillerWords > 2 ? '#ef4444' : '#10b981', fontWeight: '500' }}>
                        • Filler Words: <strong>{q.fillerWords}</strong>
                      </span>
                    )}
                    {q.wpm !== undefined && q.wpm > 0 && (
                      <span style={{ color: '#6366f1', fontWeight: '500' }}>
                        • Speech Speed: <strong>{q.wpm} WPM</strong>
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="q-video-content">
                  {q.videoUrl ? (
                    <div className="video-wrapper">
                      <video 
                        src={q.videoUrl} 
                        controls 
                        className="report-video"
                        preload="metadata"
                      />
                    </div>
                  ) : (
                    <div className="no-video-box">
                      <PlayCircle size={32} opacity={0.5} />
                      <p>No individual snippet recorded.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

export default Report;
