import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { Rocket, CheckCircle, TrendingUp, Activity, ArrowRight, LogOut, Shield, User, Trophy, ExternalLink, FileText, Code, Sparkles, Flame, Award, PlayCircle, Users, Video } from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import DemoModal from '../components/DemoModal';
import ThemeToggleButton from '../components/ThemeToggleButton';
import PerformanceTrendChart from '../components/PerformanceTrendChart';
import { apiUrl, authHeaders } from '../config/api';
import './Dashboard.css';

function Dashboard() {
  const [user, setUser] = useState(null);
  const [history, setHistory] = useState([]);
  const [announcement, setAnnouncement] = useState(null);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        setUser(JSON.parse(userData));
      } catch (err) {
        console.error("Failed to parse user from local storage", err);
      }
    }
    fetchMyHistory();
    fetchAnnouncement();
  }, []);

  const fetchAnnouncement = async () => {
    try {
      const res = await axios.get(apiUrl('/api/admin/public-config'));
      if (res.data && res.data.isAnnouncementActive && res.data.announcementText) {
        setAnnouncement(res.data.announcementText);
      }
    } catch (err) {
      console.error('Failed to fetch public config', err);
    }
  };

  const fetchMyHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await axios.get(apiUrl('/api/interview/my-history'), {
        headers: authHeaders()
      });
      setHistory(res.data);
    } catch (err) {
      console.error('Dashboard history fetch error:', err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const totalCompleted = history.length;
  const validScores = history.map(h => h.overallScore).filter(s => typeof s === 'number' && s > 0);
  const avgScoreVal = validScores.length > 0 ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length) : 0;
  const avgScoreStr = validScores.length > 0 ? `${avgScoreVal}%` : '--';

  return (
    <div className="dash-shell">
      <AnimatedBackground />
      <DemoModal 
        isOpen={showDemoModal} 
        onClose={() => setShowDemoModal(false)} 
        onStartInterview={() => navigate('/upload-resume')} 
      />
      <header className="dash-header glass-header">
        <div className="dash-brand">
          <span className="dash-live-dot" />
          Mock Interview Assistant
        </div>
        <div className="dash-header-actions">
          <button onClick={() => navigate('/gd-arena')} className="dash-logout-btn dash-nav-btn" style={{ borderColor: 'rgba(56, 189, 248, 0.65)', background: 'rgba(14, 165, 233, 0.24)' }}>
            <Users size={15} color="#38bdf8" /> GD Arena
          </button>
          <button onClick={() => navigate('/leaderboard')} className="dash-logout-btn dash-nav-btn" style={{ borderColor: 'rgba(251, 191, 36, 0.65)', background: 'rgba(245, 158, 11, 0.22)' }}>
            <Trophy size={15} color="#fbbf24" /> Leaderboard
          </button>
          <button 
            onClick={() => setShowDemoModal(true)} 
            className="dash-logout-btn dash-nav-btn" 
            style={{ borderColor: 'rgba(34, 211, 238, 0.65)', background: 'rgba(6, 182, 212, 0.22)' }}
            title="How to Use & Website Demo Guide"
          >
            <PlayCircle size={15} color="#22d3ee" /> Demo Guide
          </button>
          <button onClick={() => navigate('/profile')} className="dash-logout-btn dash-nav-btn" style={{ borderColor: 'rgba(52, 211, 153, 0.65)', background: 'rgba(16, 185, 129, 0.22)' }}>
            <Award size={15} color="#34d399" /> Certificates
          </button>
          <button onClick={() => navigate('/profile')} className="dash-logout-btn dash-nav-btn" style={{ borderColor: 'rgba(129, 140, 248, 0.65)', background: 'rgba(99, 102, 241, 0.24)' }}>
            <User size={15} color="#818cf8" /> My Profile
          </button>
          {user && (user.id || user._id) && (
            <button 
              onClick={() => {
                const url = `${window.location.origin}/p/${user.id || user._id}`;
                navigator.clipboard.writeText(url);
                alert(`Recruiter Portfolio Link copied to clipboard!\n\n${url}`);
              }} 
              className="dash-logout-btn dash-nav-btn" 
              style={{ borderColor: 'rgba(192, 132, 252, 0.65)', background: 'rgba(168, 85, 247, 0.24)' }}
              title="Copy Recruiter Shareable Portfolio Link"
            >
              <ExternalLink size={15} color="#c084fc" /> Recruiter Link
            </button>
          )}
          {user && user.role === 'admin' && (
            <button onClick={() => navigate('/admin')} className="dash-logout-btn dash-nav-btn" style={{ borderColor: 'rgba(248, 113, 113, 0.65)', background: 'rgba(239, 68, 68, 0.24)' }}>
              <Shield size={15} color="#f87171" /> Admin Panel
            </button>
          )}
          <ThemeToggleButton />
          <button onClick={handleLogout} className="dash-logout-btn dash-nav-btn" style={{ borderColor: 'rgba(203, 213, 225, 0.45)', background: 'rgba(148, 163, 184, 0.2)' }}>
            <LogOut size={15} color="#f87171" /> Log out
          </button>
        </div>
      </header>

      <main className="dash-main" style={{ maxWidth: '1200px' }}>
        {/* Background Ambient Glow */}
        <div className="dash-ambient-glow"></div>

        {/* Global Announcement Banner from Admin */}
        {announcement && (
          <div className="glass-panel dash-announcement">
            <Sparkles size={20} color="#a855f7" />
            <span style={{ flex: 1 }}>{announcement}</span>
          </div>
        )}

        <div className="dash-hero" style={{ marginBottom: '2rem' }}>
          <p className="dash-eyebrow stagger-1">Candidate Command Center</p>
          <h1 className="dash-headline stagger-2" style={{ fontSize: '3rem' }}>
            Welcome back, <span className="dash-accent-text">{user?.name || 'Candidate'}</span> 👋
          </h1>
          <p className="dash-subcopy stagger-3">
            Track your mock performance, practice technical coding questions, inspect ATS resumes, and build your AI study plan.
          </p>

          {/* Practice Streak Badge & Gamification Row */}
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
            <div className="glass-panel" style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 1rem', borderRadius: '20px',
              background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171', fontWeight: '700', fontSize: '0.88rem'
            }}>
              <Flame size={18} color="#ef4444" />
              <span>{history.length > 0 ? `${history.length}-Day Practice Streak! 🔥` : 'Start your Practice Streak today! 🔥'}</span>
            </div>

            <div className="glass-panel" style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 1rem', borderRadius: '20px',
              background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)', color: '#fbbf24', fontWeight: '700', fontSize: '0.88rem'
            }}>
              <Award size={18} color="#f59e0b" />
              <span>Badge Unlocked: {history.length >= 5 ? '🏆 Master Interviewer' : history.length >= 1 ? '🎯 First Step' : '🌱 Candidate Starter'}</span>
            </div>
          </div>
        </div>

        {/* 1. Quick Launcher Tools Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
          {/* AI GD Arena Card */}
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', padding: '1.75rem', borderRadius: '16px', border: '1px solid rgba(56, 189, 248, 0.4)', background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.15), rgba(99, 102, 241, 0.12))' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(56, 189, 248, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <Users size={26} color="#38bdf8" />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700' }}>AI Group Discussion</h3>
              <span style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem', borderRadius: '6px', background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', fontWeight: '800' }}>NEW</span>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-sub)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              Debate in a 10-min GD with 3 AI peer bots. Evaluates 2-min speaking slot, WPM, and posture.
            </p>
            <Link to="/gd-arena" className="dash-btn-primary dash-card-cta" style={{ background: 'linear-gradient(135deg, #0284c7 0%, #6366f1 100%)', boxShadow: '0 4px 15px rgba(56, 189, 248, 0.35)' }}>
              <span>Enter GD Arena</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* Start Interview Card */}
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', padding: '1.75rem', borderRadius: '16px', border: '1px solid rgba(99, 102, 241, 0.3)', background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(168, 85, 247, 0.1))' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(99, 102, 241, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <Rocket size={26} color="#6366f1" />
            </div>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: '700' }}>AI Mock Interview</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-sub)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              Upload resume and answer tailored questions with real-time video evaluation.
            </p>
            <Link to="/upload-resume" className="dash-btn-primary dash-card-cta">
              <span>Start Interview</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* ATS Resume Inspector */}
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', padding: '1.75rem', borderRadius: '16px', border: '1px solid rgba(16, 185, 129, 0.3)', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(5, 150, 105, 0.05))' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <FileText size={26} color="#10b981" />
            </div>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: '700' }}>ATS Resume Inspector</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-sub)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              Scan your resume PDF for ATS score rating (0-100) and missing keyword gaps.
            </p>
            <button onClick={() => navigate('/upload-resume')} className="dash-btn-primary dash-card-cta" style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.35)' }}>
              <span>Inspect Resume</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {/* Leaderboard Card */}
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', padding: '1.75rem', borderRadius: '16px', border: '1px solid rgba(245, 158, 11, 0.3)', background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(217, 119, 6, 0.05))' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(245, 158, 11, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <Trophy size={26} color="#f59e0b" />
            </div>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: '700' }}>Global Leaderboard</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-sub)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              See candidate rankings, top average scores, practice streaks, and tier badges.
            </p>
            <button onClick={() => navigate('/leaderboard')} className="dash-btn-primary dash-card-cta" style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)', boxShadow: '0 4px 15px rgba(245, 158, 11, 0.35)' }}>
              <span>View Leaderboard</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {/* AI Study Plan Banner */}
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', padding: '1.75rem', borderRadius: '16px', border: '1px solid rgba(168, 85, 247, 0.3)', background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.1), rgba(124, 58, 237, 0.05))' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(168, 85, 247, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <Sparkles size={26} color="#a855f7" />
            </div>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: '700' }}>AI Career Study Plan</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-sub)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              Generate a personalized 4-week action roadmap tailored to your past interviews.
            </p>
            <button onClick={() => navigate('/profile')} className="dash-btn-primary dash-card-cta" style={{ background: 'linear-gradient(135deg, #a855f7 0%, #6366f1 100%)', boxShadow: '0 4px 15px rgba(168, 85, 247, 0.35)' }}>
              <span>Open Study Plan</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {/* Live WebRTC Interview Room */}
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', padding: '1.75rem', borderRadius: '16px', border: '1px solid rgba(14, 165, 233, 0.35)', background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.14), rgba(16, 185, 129, 0.08))' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(14, 165, 233, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <Video size={26} color="#38bdf8" />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700' }}>Live WebRTC Room</h3>
              <span style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.2)', color: '#10b981', fontWeight: '800' }}>P2P</span>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-sub)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              1-on-1 WebRTC video call with peers/mentors, RTDS chat, and MediaPipe eye-contact tracking.
            </p>
            <button onClick={() => navigate('/live-interview')} className="dash-btn-primary dash-card-cta" style={{ background: 'linear-gradient(135deg, #0ea5e9 0%, #10b981 100%)', boxShadow: '0 4px 15px rgba(14, 165, 233, 0.35)' }}>
              <span>Enter WebRTC Room</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* 2. Live Performance Stats Panel */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
          <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle size={28} color="#10b981" />
            </div>
            <div>
              <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-h)' }}>{totalCompleted}</div>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-sub)', fontWeight: '500' }}>Total Interviews Completed</div>
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={28} color="#6366f1" />
            </div>
            <div>
              <div style={{ fontSize: '2rem', fontWeight: '800', color: avgScoreVal >= 70 ? '#10b981' : avgScoreVal > 0 ? '#f59e0b' : 'var(--text-h)' }}>{avgScoreStr}</div>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-sub)', fontWeight: '500' }}>Average Accuracy Score</div>
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(245, 158, 11, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Flame size={28} color="#f59e0b" />
            </div>
            <div>
              <div style={{ fontSize: '1.3rem', fontWeight: '800', color: '#f59e0b' }}>
                {avgScoreVal >= 80 ? '🥇 Gold Tier' : avgScoreVal >= 60 ? '🥈 Silver Tier' : '🥉 Bronze Tier'}
              </div>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-sub)', fontWeight: '500' }}>Candidate Performance Tier</div>
            </div>
          </div>
        </div>

        {/* 2.5 Performance Trend Graph & Skill Breakdown */}
        <PerformanceTrendChart history={history} />

        {/* 3. Live Recent Activity Feed Card */}
        <div className="glass-panel" style={{ padding: '2rem', borderRadius: '16px', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Activity size={22} color="#6366f1" />
              <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '700' }}>Recent Practice Sessions</h3>
            </div>
            {history.length > 0 && (
              <button onClick={() => navigate('/profile')} style={{ background: 'none', border: 'none', color: '#6366f1', cursor: 'pointer', fontSize: '0.9rem', fontWeight: '700' }}>
                View All History ({history.length})
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="dash-empty-box">
              <Activity size={40} opacity={0.3} style={{ marginBottom: '0.75rem' }} />
              <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-h)' }}>No recent interview records found</h4>
              <p style={{ fontSize: '0.9rem', marginTop: '0.4rem' }}>Upload your resume and complete your first AI mock interview today!</p>
              <button onClick={() => navigate('/upload-resume')} className="dash-btn-primary" style={{ marginTop: '1.25rem', display: 'inline-flex' }}>
                Start First Interview
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {history.slice(0, 4).map((record, idx) => (
                <div 
                  key={record._id || idx}
                  onClick={() => navigate(`/report/${record._id}`)}
                  className="dash-history-row"
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700' }}>
                      #{history.length - idx}
                    </div>
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '1rem', color: 'var(--text-h)' }}>
                        Mock Technical Interview ({(record.questions || []).length} Questions)
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-sub)', marginTop: '0.2rem' }}>
                        {new Date(record.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ 
                      fontWeight: '800', fontSize: '0.95rem', padding: '0.3rem 0.8rem', 
                      borderRadius: '16px', background: record.overallScore >= 70 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                      color: record.overallScore >= 70 ? '#10b981' : '#f59e0b',
                      border: `1px solid ${record.overallScore >= 70 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
                    }}>
                      {record.overallScore}% Accuracy
                    </span>
                    <button className="dash-logout-btn" style={{ padding: '0.4rem 0.8rem', fontSize: '0.82rem' }}>
                      <ExternalLink size={15} /> View Report
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="dash-footer glass-header">
        <div className="dash-footer-content">
          <p>© {new Date().getFullYear()} Mock Interview AI. All rights reserved.</p>
          <div className="dash-footer-links">
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/terms-of-service">Terms of Service</Link>
            <Link to="/contact-support">Contact Support</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Dashboard;
