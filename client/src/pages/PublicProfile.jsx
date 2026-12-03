import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Award, ShieldCheck, CheckCircle2, Video, TrendingUp, Sparkles, MapPin, Briefcase, GraduationCap, Link2, Code2 } from 'lucide-react';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { apiUrl } from '../config/api';
import './PublicProfile.css';

function PublicProfile() {
  const { userId } = useParams();
  const navigate = useNavigate();
  
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchPublicProfile();
  }, [userId]);

  const fetchPublicProfile = async () => {
    try {
      setLoading(true);
      const res = await axios.get(apiUrl(`/api/interview/public-profile/${userId}`));
      setProfileData(res.data);
    } catch (err) {
      console.error('Failed to fetch public profile', err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="pub-loading-screen">
        <div className="pub-spinner" />
        <p>Loading Candidate Verified Portfolio...</p>
      </div>
    );
  }

  if (error || !profileData) {
    return (
      <div className="pub-error-screen">
        <h2>Candidate Portfolio Not Found</h2>
        <p>The candidate profile link is invalid or may have been removed.</p>
        <button onClick={() => navigate('/')} className="pub-btn">Return Home</button>
      </div>
    );
  }

  const { candidate, totalInterviews, avgScore, bestScore, recentInterviews } = profileData;

  return (
    <div className="pub-shell">
      <header className="pub-header glass-panel">
        <div className="pub-brand">
          <Award size={24} className="text-accent" />
          <span className="pub-brand-title">Mock Interview AI Verified Portfolio</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <ThemeToggleButton />
          <button onClick={() => navigate('/login')} className="pub-login-btn glass-panel">
            Sign In
          </button>
        </div>
      </header>

      <main className="pub-main">
        {/* Candidate Banner */}
        <div className="pub-card glass-panel pub-hero-card">
          <div className="pub-avatar-large">
            {(candidate.name || 'C').charAt(0).toUpperCase()}
          </div>

          <div className="pub-user-meta">
            <div className="pub-verified-badge">
              <ShieldCheck size={16} /> Verified Candidate Profile
            </div>
            <h1 className="pub-name">{candidate.name}</h1>
            <p className="pub-email">{candidate.email}</p>
            {candidate.profileDetails && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem', marginTop: '0.45rem', fontSize: '0.86rem', color: 'var(--text-sub, #94a3b8)' }}>
                {candidate.profileDetails.currentRole && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Briefcase size={14} /> {candidate.profileDetails.currentRole}
                  </span>
                )}
                {candidate.profileDetails.location && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <MapPin size={14} /> {candidate.profileDetails.location}
                  </span>
                )}
                {candidate.profileDetails.education && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <GraduationCap size={14} /> {candidate.profileDetails.education}
                  </span>
                )}
                {candidate.profileDetails.linkedin && (
                  <a href={candidate.profileDetails.linkedin} target="_blank" rel="noreferrer" style={{ color: '#818cf8', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textDecoration: 'none', fontWeight: 600 }}>
                    <Link2 size={14} /> LinkedIn
                  </a>
                )}
                {candidate.profileDetails.github && (
                  <a href={candidate.profileDetails.github} target="_blank" rel="noreferrer" style={{ color: '#818cf8', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textDecoration: 'none', fontWeight: 600 }}>
                    <Code2 size={14} /> GitHub
                  </a>
                )}
              </div>
            )}
            <p className="pub-joined">Platform Member since {new Date(candidate.createdAt).getFullYear()}</p>
          </div>
        </div>

        {candidate.profileDetails?.skills && (
          <div className="pub-card glass-panel" style={{ marginBottom: '1.25rem' }}>
            <h3 className="pub-section-title"><Code2 size={18} /> Verified Skills &amp; Summary</h3>
            {candidate.profileDetails.summary && (
              <p style={{ margin: '0 0 0.75rem', fontSize: '0.92rem', lineHeight: 1.55, color: 'var(--text)' }}>
                {candidate.profileDetails.summary}
              </p>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {candidate.profileDetails.skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 15).map((skill, idx) => (
                <span key={idx} className="pub-badge-pill badge-purple" style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem' }}>
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Metrics Bar */}
        <div className="pub-stats-grid">
          <div className="pub-stat-card glass-panel">
            <span className="stat-label">Best AI Interview Score</span>
            <div className="stat-val text-green">{bestScore}%</div>
            <span className="stat-sub">Highest performance rating</span>
          </div>

          <div className="pub-stat-card glass-panel">
            <span className="stat-label">Average Accuracy</span>
            <div className="stat-val text-purple">{avgScore}%</div>
            <span className="stat-sub">Across all mock sessions</span>
          </div>

          <div className="pub-stat-card glass-panel">
            <span className="stat-label">Sessions Completed</span>
            <div className="stat-val text-cyan">{totalInterviews}</div>
            <span className="stat-sub">Verified AI interviews</span>
          </div>
        </div>

        {/* Verified Badges & Certifications */}
        <div className="pub-card glass-panel mt-4">
          <h3 className="pub-section-title"><Sparkles size={18} /> Candidate Achievement Badges</h3>
          <div className="pub-badges-flex">
            {bestScore >= 80 && (
              <div className="pub-badge-pill badge-gold">
                <Award size={16} /> 🏆 Top Performer (Score 80%+)
              </div>
            )}
            {totalInterviews >= 3 && (
              <div className="pub-badge-pill badge-purple">
                <TrendingUp size={16} /> 🔥 Persistent Interviewer (3+ Sessions)
              </div>
            )}
            <div className="pub-badge-pill badge-green">
              <CheckCircle2 size={16} /> ✅ Identity & Role Verified
            </div>
          </div>
        </div>

        {/* Interview Performance Log */}
        <div className="pub-card glass-panel mt-4">
          <h3 className="pub-section-title"><Video size={18} /> Verified Interview Log</h3>
          {recentInterviews.length === 0 ? (
            <p className="text-dim py-3">No public interview records logged yet.</p>
          ) : (
            <div className="pub-log-list">
              {recentInterviews.map((item, idx) => (
                <div key={idx} className="pub-log-item glass-panel">
                  <div>
                    <div className="font-semibold text-white">Interview Session #{recentInterviews.length - idx}</div>
                    <div className="text-sm text-dim">{new Date(item.createdAt).toLocaleDateString()}</div>
                  </div>

                  <div className="score-badge-pill" style={{
                    backgroundColor: item.overallScore >= 70 ? 'rgba(34,197,94,0.2)' : 'rgba(234,179,8,0.2)',
                    color: item.overallScore >= 70 ? '#4ade80' : '#facc15'
                  }}>
                    {item.overallScore}% Overall Score
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default PublicProfile;
