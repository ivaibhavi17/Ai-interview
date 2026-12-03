import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { User, Mail, Award, Calendar, ExternalLink, Trash2, ArrowLeft, Activity, ShieldCheck, CheckCircle2, FileText, Zap, Edit3, Save, X, Key, Phone, MapPin, Briefcase, GraduationCap, Link2, Code2, Clock } from 'lucide-react';
import CertificateModal from '../components/CertificateModal';
import ChangePasswordModal from '../components/ChangePasswordModal';
import AnimatedBackground from '../components/AnimatedBackground';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { apiUrl, authHeaders } from '../config/api';
import './Profile.css';

const EMPTY_PROFILE_DETAILS = {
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

function Profile() {
  const [user, setUser] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [studyPlan, setStudyPlan] = useState(null);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [selectedCertRecord, setSelectedCertRecord] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editDetails, setEditDetails] = useState(EMPTY_PROFILE_DETAILS);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState({ type: '', text: '' });
  const [showChangePassword, setShowChangePassword] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchProfileAndHistory();
  }, []);

  const fetchProfileAndHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const cachedUser = localStorage.getItem('user');
      if (cachedUser) {
        try {
          setUser(JSON.parse(cachedUser));
        } catch (parseErr) {
          console.warn('Failed to parse cached user:', parseErr);
        }
      }

      const [userResult, histResult] = await Promise.allSettled([
        axios.get(apiUrl('/api/auth/me'), {
          headers: authHeaders()
        }),
        axios.get(apiUrl('/api/interview/my-history'), {
          headers: authHeaders()
        })
      ]);

      if (userResult.status === 'fulfilled' && userResult.value.data?.user) {
        setUser(userResult.value.data.user);
        localStorage.setItem('user', JSON.stringify(userResult.value.data.user));
      } else if (userResult.status === 'rejected' && userResult.reason?.response?.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
        return;
      }

      if (histResult.status === 'fulfilled' && Array.isArray(histResult.value.data)) {
        setHistory(histResult.value.data);
      }
    } catch (err) {
      console.error("Profile load error:", err);
      setError("Failed to load profile details.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateStudyPlan = async () => {
    setGeneratingPlan(true);
    try {
      const res = await axios.post(apiUrl('/api/ai/generate-study-plan'), {
        interviewHistory: history,
        userName: user?.name || 'Candidate'
      }, {
        headers: authHeaders()
      });
      setStudyPlan(res.data.plan);
    } catch (err) {
      console.error('Study plan gen error:', err);
      alert('Failed to generate AI study plan.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleStartEdit = () => {
    setEditName(user?.name || '');
    setEditEmail(user?.email || '');
    setEditDetails({
      ...EMPTY_PROFILE_DETAILS,
      ...(user?.profileDetails || {})
    });
    setProfileStatus({ type: '', text: '' });
    setIsEditing(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileStatus({ type: '', text: '' });
    setSavingProfile(true);
    try {
      const res = await axios.put(apiUrl('/api/auth/me'), {
        name: editName,
        email: editEmail,
        profileDetails: editDetails
      }, {
        headers: authHeaders()
      });

      if (res.data?.user) {
        setUser(res.data.user);
        localStorage.setItem('user', JSON.stringify(res.data.user));
      }
      setIsEditing(false);
      setProfileStatus({ type: 'success', text: 'Profile updated successfully!' });
    } catch (err) {
      console.error('Update profile error:', err);
      setProfileStatus({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update profile.'
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteRecord = async (id, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this interview record?")) return;
    try {
      await axios.delete(apiUrl(`/api/interview/${id}`), {
        headers: authHeaders()
      });
      setHistory(prev => prev.filter(item => item._id !== id));
    } catch (err) {
      console.error("Delete history error:", err);
      alert("Failed to delete interview record.");
    }
  };

  if (loading) {
    return (
      <div className="profile-shell" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <AnimatedBackground />
        <div style={{ color: 'var(--text-h)', fontWeight: '600', zIndex: 1 }}>Loading User Profile...</div>
      </div>
    );
  }

  // Calculate statistics
  const totalInterviews = history.length;
  const validScores = history.map(h => h.overallScore).filter(s => typeof s === 'number' && s > 0);
  const avgScore = validScores.length > 0 ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length) : 0;
  const maxScore = validScores.length > 0 ? Math.max(...validScores) : 0;
  const totalQuestions = history.reduce((acc, item) => acc + (item.questions ? item.questions.length : 0), 0);

  return (
    <div className="profile-shell">
      <AnimatedBackground />
      <header className="dash-header glass-header">
        <div className="dash-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <User size={24} color="#6366f1" />
          User Profile & History
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <ThemeToggleButton />
          <button onClick={() => navigate('/dashboard')} className="dash-logout-btn dash-nav-btn" style={{ width: 'auto', padding: '0 1rem', borderColor: 'rgba(129, 140, 248, 0.55)', background: 'rgba(99, 102, 241, 0.22)' }}>
            <ArrowLeft size={16} color="#a5b4fc" /> Back to Dashboard
          </button>
        </div>
      </header>

      <main className="profile-main">
        {/* User Info Header Card */}
        <div className="profile-user-card glass-panel stagger-1">
          {!isEditing ? (
            <>
              <div className="profile-user-main">
                <div className="profile-avatar-box">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="profile-user-details">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <h1 className="profile-user-name">{user?.name || 'Candidate Name'}</h1>
                    {user?.role === 'admin' ? (
                      <span className="profile-role-badge admin"><ShieldCheck size={14} /> Admin</span>
                    ) : (
                      <span className="profile-role-badge candidate"><CheckCircle2 size={14} /> Candidate</span>
                    )}
                  </div>
                  <p className="profile-user-email">
                    <Mail size={15} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
                    {user?.email || 'user@example.com'}
                  </p>
                  {user?.profileDetails && (
                    <div className="profile-synced-meta">
                      {user.profileDetails.currentRole && (
                        <span><Briefcase size={13} /> {user.profileDetails.currentRole}</span>
                      )}
                      {user.profileDetails.location && (
                        <span><MapPin size={13} /> {user.profileDetails.location}</span>
                      )}
                      {user.profileDetails.phone && (
                        <span><Phone size={13} /> {user.profileDetails.phone}</span>
                      )}
                      {user.profileDetails.experience && (
                        <span><Clock size={13} /> {user.profileDetails.experience}</span>
                      )}
                      {user.profileDetails.education && (
                        <span><GraduationCap size={13} /> {user.profileDetails.education}</span>
                      )}
                      {user.profileDetails.linkedin && (
                        <a href={user.profileDetails.linkedin} target="_blank" rel="noreferrer"><Link2 size={13} /> LinkedIn</a>
                      )}
                      {user.profileDetails.github && (
                        <a href={user.profileDetails.github} target="_blank" rel="noreferrer"><Code2 size={13} /> GitHub</a>
                      )}
                    </div>
                  )}
                  {user?.profileDetails?.skills && (
                    <div className="profile-skills-row">
                      {user.profileDetails.skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12).map((skill, idx) => (
                        <span key={idx} className="profile-skill-chip">{skill}</span>
                      ))}
                    </div>
                  )}
                  {user?.profileDetails?.summary && (
                    <p className="profile-summary-text">{user.profileDetails.summary}</p>
                  )}
                  {profileStatus.text && (
                    <div className={`profile-feedback-msg ${profileStatus.type}`} style={{ marginTop: '0.4rem' }}>
                      {profileStatus.text}
                    </div>
                  )}
                </div>
              </div>
              <div className="profile-card-actions">
                <button type="button" onClick={handleStartEdit} className="profile-edit-btn">
                  <Edit3 size={15} /> Edit Profile
                </button>
                <button type="button" onClick={() => setShowChangePassword(true)} className="profile-edit-btn profile-password-btn">
                  <Key size={15} /> Change Password
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSaveProfile} className="profile-edit-form">
              <div className="profile-edit-grid">
                <div className="profile-edit-field">
                  <label htmlFor="profileEditName">Full Name</label>
                  <input
                    id="profileEditName"
                    type="text"
                    className="profile-edit-input"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Enter your name"
                    required
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field">
                  <label htmlFor="profileEditEmail">Email Address</label>
                  <input
                    id="profileEditEmail"
                    type="email"
                    className="profile-edit-input"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field">
                  <label htmlFor="profileEditPhone">Phone</label>
                  <input
                    id="profileEditPhone"
                    type="text"
                    className="profile-edit-input"
                    value={editDetails.phone}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="+91 ..."
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field">
                  <label htmlFor="profileEditLocation">Location</label>
                  <input
                    id="profileEditLocation"
                    type="text"
                    className="profile-edit-input"
                    value={editDetails.location}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, location: e.target.value }))}
                    placeholder="City, Country"
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field">
                  <label htmlFor="profileEditRole">Current / Target Role</label>
                  <input
                    id="profileEditRole"
                    type="text"
                    className="profile-edit-input"
                    value={editDetails.currentRole}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, currentRole: e.target.value }))}
                    placeholder="Full Stack Developer"
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field">
                  <label htmlFor="profileEditExp">Experience</label>
                  <input
                    id="profileEditExp"
                    type="text"
                    className="profile-edit-input"
                    value={editDetails.experience}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, experience: e.target.value }))}
                    placeholder="2+ years / Fresher"
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field">
                  <label htmlFor="profileEditEdu">Education</label>
                  <input
                    id="profileEditEdu"
                    type="text"
                    className="profile-edit-input"
                    value={editDetails.education}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, education: e.target.value }))}
                    placeholder="B.Tech / University"
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field">
                  <label htmlFor="profileEditLinkedin">LinkedIn URL</label>
                  <input
                    id="profileEditLinkedin"
                    type="text"
                    className="profile-edit-input"
                    value={editDetails.linkedin}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, linkedin: e.target.value }))}
                    placeholder="https://linkedin.com/in/..."
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field">
                  <label htmlFor="profileEditGithub">GitHub URL</label>
                  <input
                    id="profileEditGithub"
                    type="text"
                    className="profile-edit-input"
                    value={editDetails.github}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, github: e.target.value }))}
                    placeholder="https://github.com/..."
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="profileEditSkills">Skills (comma separated)</label>
                  <input
                    id="profileEditSkills"
                    type="text"
                    className="profile-edit-input"
                    value={editDetails.skills}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, skills: e.target.value }))}
                    placeholder="React, Node.js, Python..."
                    disabled={savingProfile}
                  />
                </div>
                <div className="profile-edit-field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="profileEditSummary">Summary</label>
                  <textarea
                    id="profileEditSummary"
                    rows={2}
                    className="profile-edit-input"
                    value={editDetails.summary}
                    onChange={(e) => setEditDetails(prev => ({ ...prev, summary: e.target.value }))}
                    placeholder="Short candidate summary..."
                    disabled={savingProfile}
                  />
                </div>
              </div>

              {profileStatus.text && (
                <div className={`profile-feedback-msg ${profileStatus.type}`}>
                  {profileStatus.text}
                </div>
              )}

              <div className="profile-edit-actions">
                <button type="submit" className="profile-save-btn" disabled={savingProfile}>
                  <Save size={15} /> {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  className="profile-cancel-btn"
                  onClick={() => { setIsEditing(false); setProfileStatus({ type: '', text: '' }); }}
                  disabled={savingProfile}
                >
                  <X size={15} /> Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Analytics Summary Stats */}
        <div className="profile-stats-grid stagger-2">
          <div className="profile-stat-card glass-panel">
            <div className="stat-icon-wrapper" style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1' }}>
              <FileText size={22} />
            </div>
            <div>
              <div className="stat-val">{totalInterviews}</div>
              <div className="stat-lbl">Total Interviews</div>
            </div>
          </div>

          <div className="profile-stat-card glass-panel">
            <div className="stat-icon-wrapper" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>
              <Award size={22} />
            </div>
            <div>
              <div className="stat-val">{avgScore}%</div>
              <div className="stat-lbl">Average Score</div>
            </div>
          </div>

          <div className="profile-stat-card glass-panel">
            <div className="stat-icon-wrapper" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}>
              <Zap size={22} />
            </div>
            <div>
              <div className="stat-val">{maxScore}%</div>
              <div className="stat-lbl">Best Score</div>
            </div>
          </div>

          <div className="profile-stat-card glass-panel">
            <div className="stat-icon-wrapper" style={{ background: 'rgba(236, 72, 153, 0.15)', color: '#ec4899' }}>
              <Activity size={22} />
            </div>
            <div>
              <div className="stat-val">{totalQuestions}</div>
              <div className="stat-lbl">Questions Answered</div>
            </div>
          </div>
        </div>

        {/* AI Career & Study Plan Generator */}
        <div className="glass-panel stagger-2" style={{ padding: '2rem', borderRadius: '16px', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h2 className="profile-section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Zap size={22} color="#f59e0b" /> AI Personalized Study Plan & Career Roadmap
              </h2>
              <p style={{ color: 'var(--text-sub)', fontSize: '0.9rem', marginTop: '0.3rem' }}>
                Get an AI-generated analysis of your strengths, weaknesses, and a 4-week learning roadmap based on all past interview records.
              </p>
            </div>
            <button 
              onClick={handleGenerateStudyPlan} 
              disabled={generatingPlan}
              className="dash-btn-primary"
              style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)', padding: '0.6rem 1.25rem' }}
            >
              {generatingPlan ? 'Analyzing Performance...' : 'Generate AI Study Plan'}
            </button>
          </div>

          {studyPlan && (
            <div style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
              <p style={{ fontStyle: 'italic', color: '#10b981', fontWeight: '500', marginBottom: '1.5rem' }}>
                "{typeof studyPlan.overallAdvice === 'string' ? studyPlan.overallAdvice : Array.isArray(studyPlan.overallAdvice) ? studyPlan.overallAdvice.join(' ') : JSON.stringify(studyPlan.overallAdvice || '')}"
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ background: 'rgba(16, 185, 129, 0.08)', padding: '1.25rem', borderRadius: '12px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                  <h3 style={{ color: '#10b981', fontSize: '1rem', marginTop: 0 }}>💪 Top Strengths</h3>
                  <ul style={{ paddingLeft: '1.2rem', margin: '0.5rem 0 0 0', fontSize: '0.9rem', lineHeight: '1.6' }}>
                    {Array.isArray(studyPlan.topStrengths) && studyPlan.topStrengths.map((str, i) => (
                      <li key={i}>
                        {typeof str === 'string' ? str : (str.name ? `${str.name}: ${str.description || ''}` : JSON.stringify(str))}
                      </li>
                    ))}
                  </ul>
                </div>

                <div style={{ background: 'rgba(239, 68, 68, 0.08)', padding: '1.25rem', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                  <h3 style={{ color: '#ef4444', fontSize: '1rem', marginTop: 0 }}>⚠️ Areas to Improve</h3>
                  <ul style={{ paddingLeft: '1.2rem', margin: '0.5rem 0 0 0', fontSize: '0.9rem', lineHeight: '1.6' }}>
                    {Array.isArray(studyPlan.areasToImprove) && studyPlan.areasToImprove.map((area, i) => (
                      <li key={i}>
                        {typeof area === 'string' ? area : (area.name ? `${area.name}: ${area.description || ''}` : JSON.stringify(area))}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <h3 style={{ fontSize: '1.1rem', marginTop: '1.5rem', marginBottom: '1rem' }}>📅 Action Roadmap</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                {Array.isArray(studyPlan.weeklyRoadmap) ? (
                  studyPlan.weeklyRoadmap.map((item, i) => (
                    <div key={i} style={{ background: 'rgba(99, 102, 241, 0.08)', padding: '1rem', borderRadius: '10px', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                      <div style={{ fontWeight: '700', color: '#6366f1', fontSize: '0.85rem' }}>Week {item.week || i+1}</div>
                      <div style={{ fontWeight: '600', marginTop: '0.2rem', fontSize: '0.95rem' }}>{item.focusTopic || item.topic || 'Focus Area'}</div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-sub)', marginTop: '0.4rem' }}>{item.actionItem || item.description || ''}</div>
                    </div>
                  ))
                ) : (
                  Object.entries(studyPlan.weeklyRoadmap || {}).map(([key, val], i) => (
                    <div key={i} style={{ background: 'rgba(99, 102, 241, 0.08)', padding: '1rem', borderRadius: '10px', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                      <div style={{ fontWeight: '700', color: '#6366f1', fontSize: '0.85rem' }}>{key}</div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-sub)', marginTop: '0.4rem' }}>
                        {typeof val === 'string' ? val : JSON.stringify(val)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* History List Section */}
        <div className="profile-history-section glass-panel stagger-3">
          <h2 className="profile-section-title">
            <Calendar size={20} color="#6366f1" /> Interview History & Reports
          </h2>

          {history.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-sub)' }}>
              <FileText size={48} opacity={0.3} style={{ marginBottom: '1rem' }} />
              <h3>No interview records found yet.</h3>
              <p style={{ marginTop: '0.5rem' }}>Upload your resume and complete a mock interview to see your detailed performance history here!</p>
              <button 
                onClick={() => navigate('/upload-resume')} 
                className="dash-btn-primary" 
                style={{ marginTop: '1.5rem', display: 'inline-flex' }}
              >
                Start First Mock Interview
              </button>
            </div>
          ) : (
            <div className="history-list">
              {history.map((record, idx) => {
                const scoreColor = record.overallScore >= 80 ? '#10b981' : record.overallScore >= 60 ? '#f59e0b' : '#ef4444';
                return (
                  <div 
                    key={record._id} 
                    className="history-item-card"
                    onClick={() => navigate(`/report/${record._id}`)}
                  >
                    <div className="history-info">
                      <div className="history-q-count">
                        <span className="history-num">#{totalInterviews - idx}</span>
                        <span>{record.questions ? record.questions.length : 0} Questions Answered</span>
                      </div>
                      <div className="history-date">
                        {new Date(record.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>

                    <div className="history-actions">
                      <div className="history-score-tag" style={{ background: `${scoreColor}20`, color: scoreColor, border: `1px solid ${scoreColor}40` }}>
                        Score: <strong>{record.overallScore}%</strong>
                      </div>

                      {record.overallScore >= 0 && (
                        <button 
                          className="history-view-btn"
                          style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', borderColor: 'rgba(245, 158, 11, 0.4)' }}
                          onClick={(e) => { e.stopPropagation(); setSelectedCertRecord(record); }}
                          title="Claim Certificate"
                        >
                          <ShieldCheck size={16} /> Certificate
                        </button>
                      )}

                      <button 
                        className="history-view-btn"
                        onClick={(e) => { e.stopPropagation(); navigate(`/report/${record._id}`); }}
                        title="View Detailed Report"
                      >
                        <ExternalLink size={16} /> View Report
                      </button>

                      <button 
                        className="history-del-btn"
                        onClick={(e) => handleDeleteRecord(record._id, e)}
                        title="Delete Record"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {selectedCertRecord && (
        <CertificateModal 
          candidateName={user?.name || 'Candidate'}
          score={selectedCertRecord.overallScore}
          date={selectedCertRecord.createdAt}
          onClose={() => setSelectedCertRecord(null)}
        />
      )}

      {showChangePassword && (
        <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
      )}
    </div>
  );
}

export default Profile;
