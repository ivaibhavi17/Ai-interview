import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import { 
  Users, Activity, Trash2, ArrowLeft, FileText, Award, Video, 
  Search, Shield, UserCheck, RefreshCw, Eye, X, CheckCircle2,
  TrendingUp, Sparkles, Filter, AlertCircle, HelpCircle, Settings,
  Download, Plus, Megaphone, Save, Sliders, Check, Radio
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { API_BASE_URL, apiUrl } from '../config/api';
import './AdminDashboard.css';

function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'users' | 'interviews' | 'resumes' | 'questions' | 'settings'
  
  // Data states
  const [users, setUsers] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [configData, setConfigData] = useState({
    announcementText: '',
    isAnnouncementActive: true,
    maxQuestionsDefault: 5,
    aiEvaluationMode: 'Balanced'
  });

  const [stats, setStats] = useState({ users: 0, interviews: 0, resumes: 0, questionsCount: 0, avgScore: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  
  // Placement Cell GD State
  const [gdBatchRecords, setGdBatchRecords] = useState([]);
  const [gdSearch, setGdSearch] = useState('');

  // Live RTDS Proctoring Monitor State
  const [liveRtdsSessions, setLiveRtdsSessions] = useState([]);
  const [rtdsStatus, setRtdsStatus] = useState('Connecting...');

  // Filters & Modals
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [interviewSearch, setInterviewSearch] = useState('');
  const [resumeSearch, setResumeSearch] = useState('');
  const [questionSearch, setQuestionSearch] = useState('');

  const [selectedInterview, setSelectedInterview] = useState(null);
  const [selectedResume, setSelectedResume] = useState(null);

  // New Question Form state
  const [newQCategory, setNewQCategory] = useState('Tech');
  const [newQRole, setNewQRole] = useState('Frontend Developer');
  const [newQText, setNewQText] = useState('');
  const [newQDifficulty, setNewQDifficulty] = useState('Medium');
  const [isAddingQ, setIsAddingQ] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (!userStr || !token) {
      navigate('/login');
      return;
    }

    try {
      const userData = JSON.parse(userStr);
      if (userData.role !== 'admin') {
        navigate('/dashboard');
        return;
      }
    } catch {
      navigate('/login');
      return;
    }

    fetchAllAdminData(token);
  }, [navigate]);

  useEffect(() => {
    const socket = io(API_BASE_URL || undefined, { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      setRtdsStatus('RTDS Connected');
      socket.emit('admin:subscribe-proctoring');
    });
    socket.on('admin:proctoring-snapshot', (sessions) => {
      setLiveRtdsSessions(Array.isArray(sessions) ? sessions : []);
    });
    socket.on('disconnect', () => {
      setRtdsStatus('Disconnected');
    });
    return () => {
      socket.emit('admin:unsubscribe-proctoring');
      socket.disconnect();
    };
  }, []);

  const fetchAllAdminData = async (tokenOverride) => {
    const token = tokenOverride || localStorage.getItem('token');
    if (!token) return;

    try {
      setRefreshing(true);
      const authHeader = { headers: { Authorization: `Bearer ${token}` } };
      
      const [statsRes, usersRes, interviewsRes, resumesRes, questionsRes, configRes] = await Promise.all([
        axios.get(apiUrl('/api/admin/stats'), authHeader),
        axios.get(apiUrl('/api/admin/users'), authHeader),
        axios.get(apiUrl('/api/admin/interviews'), authHeader),
        axios.get(apiUrl('/api/admin/resumes'), authHeader),
        axios.get(apiUrl('/api/admin/questions'), authHeader),
        axios.get(apiUrl('/api/admin/config'), authHeader)
      ]);
      
      setStats(statsRes.data);
      setUsers(usersRes.data);
      setInterviews(interviewsRes.data);
      setResumes(resumesRes.data);
      setQuestions(questionsRes.data);
      if (configRes.data) setConfigData(configRes.data);

      // Fetch Placement Cell GD Batch Records
      try {
        const gdRes = await axios.get(apiUrl('/api/gd/admin/batch-records'));
        if (gdRes.data && gdRes.data.records) {
          setGdBatchRecords(gdRes.data.records);
        }
      } catch (gdErr) {
        console.warn('Placement GD batch fetch notice:', gdErr.message);
      }
    } catch (error) {
      console.error('Failed to fetch admin data', error);
      if (error.response && error.response.status === 401) {
        navigate('/login');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // User Actions
  const handleToggleRole = async (userId, currentRole) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    if (!window.confirm(`Are you sure you want to change this user's role to ${newRole.toUpperCase()}?`)) return;

    try {
      const token = localStorage.getItem('token');
      const authHeader = { headers: { Authorization: `Bearer ${token}` } };
      await axios.put(apiUrl(`/api/admin/users/${userId}/role`), { role: newRole }, authHeader);
      
      setUsers(users.map(u => u._id === userId ? { ...u, role: newRole } : u));
    } catch (error) {
      alert(error.response?.data?.message || 'Error updating user role');
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    if (!window.confirm(`Are you sure you want to delete user "${userName}"? This will permanently remove all their interview records and resumes!`)) return;

    try {
      const token = localStorage.getItem('token');
      const authHeader = { headers: { Authorization: `Bearer ${token}` } };
      await axios.delete(apiUrl(`/api/admin/users/${userId}`), authHeader);

      setUsers(users.filter(u => u._id !== userId));
      setInterviews(interviews.filter(i => i.userId?._id !== userId));
      setResumes(resumes.filter(r => r.userId?._id !== userId));
      setStats(prev => ({ ...prev, users: Math.max(0, prev.users - 1) }));
    } catch (error) {
      alert(error.response?.data?.message || 'Error deleting user');
    }
  };

  // Interview Actions
  const handleDeleteInterview = async (interviewId) => {
    if (!window.confirm('Are you sure you want to delete this interview record?')) return;

    try {
      const token = localStorage.getItem('token');
      const authHeader = { headers: { Authorization: `Bearer ${token}` } };
      await axios.delete(apiUrl(`/api/admin/interviews/${interviewId}`), authHeader);

      setInterviews(interviews.filter(i => i._id !== interviewId));
      setStats(prev => ({ ...prev, interviews: Math.max(0, prev.interviews - 1) }));
      if (selectedInterview?._id === interviewId) setSelectedInterview(null);
    } catch (error) {
      alert(error.response?.data?.message || 'Error deleting interview record');
    }
  };

  // Question Bank Actions
  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!newQText.trim()) return alert('Question text is required');

    try {
      const token = localStorage.getItem('token');
      const authHeader = { headers: { Authorization: `Bearer ${token}` } };
      const res = await axios.post(apiUrl('/api/admin/questions'), {
        category: newQCategory,
        roleTitle: newQRole,
        questionText: newQText,
        difficulty: newQDifficulty
      }, authHeader);

      setQuestions([res.data, ...questions]);
      setNewQText('');
      setIsAddingQ(false);
      setStats(prev => ({ ...prev, questionsCount: prev.questionsCount + 1 }));
    } catch (error) {
      alert(error.response?.data?.message || 'Error creating question');
    }
  };

  const handleDeleteQuestion = async (qId) => {
    if (!window.confirm('Delete this custom question from Question Bank?')) return;

    try {
      const token = localStorage.getItem('token');
      const authHeader = { headers: { Authorization: `Bearer ${token}` } };
      await axios.delete(apiUrl(`/api/admin/questions/${qId}`), authHeader);

      setQuestions(questions.filter(q => q._id !== qId));
      setStats(prev => ({ ...prev, questionsCount: Math.max(0, prev.questionsCount - 1) }));
    } catch (error) {
      alert(error.response?.data?.message || 'Error deleting question');
    }
  };

  // Config Update
  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const authHeader = { headers: { Authorization: `Bearer ${token}` } };
      const res = await axios.put(apiUrl('/api/admin/config'), configData, authHeader);

      setConfigData(res.data.config);
      setSaveSuccessMsg('System configuration saved successfully!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (error) {
      alert(error.response?.data?.message || 'Error saving settings');
    }
  };

  // CSV Exports
  const handleExportCSV = async (type) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(apiUrl(`/api/admin/export/${type}`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}_export_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (error) {
      console.error('Export failed', error);
      alert('Failed to export CSV');
    }
  };

  // Filters
  const filteredUsers = users.filter(u => {
    const matchesSearch = u.name?.toLowerCase().includes(userSearch.toLowerCase()) || 
                          u.email?.toLowerCase().includes(userSearch.toLowerCase());
    const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    return matchesSearch && matchesRole;
  });

  const filteredInterviews = interviews.filter(i => {
    const userName = i.userId?.name || 'Unknown';
    const userEmail = i.userId?.email || '';
    return userName.toLowerCase().includes(interviewSearch.toLowerCase()) || 
           userEmail.toLowerCase().includes(interviewSearch.toLowerCase());
  });

  const filteredResumes = resumes.filter(r => {
    const userName = r.userId?.name || 'Unknown';
    const fileName = r.fileName || '';
    return userName.toLowerCase().includes(resumeSearch.toLowerCase()) || 
           fileName.toLowerCase().includes(resumeSearch.toLowerCase());
  });

  const filteredQuestions = questions.filter(q => {
    return q.questionText?.toLowerCase().includes(questionSearch.toLowerCase()) ||
           q.category?.toLowerCase().includes(questionSearch.toLowerCase()) ||
           q.roleTitle?.toLowerCase().includes(questionSearch.toLowerCase());
  });

  if (loading) {
    return (
      <div className="admin-loading-screen">
        <div className="admin-spinner" />
        <p>Loading Admin Control Suite...</p>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      {/* Header */}
      <header className="admin-header glass-panel">
        <div className="admin-brand">
          <div className="brand-dot-wrapper">
            <span className="brand-dot" />
          </div>
          <div>
            <h1 className="admin-title">Admin Control Suite</h1>
            <p className="admin-subtitle">Mock Interview AI System Intelligence & Management</p>
          </div>
        </div>

        <div className="admin-header-actions">
          <ThemeToggleButton />
          <button 
            className="refresh-btn glass-panel" 
            onClick={() => fetchAllAdminData()}
            disabled={refreshing}
            title="Refresh Data"
          >
            <RefreshCw size={16} className={refreshing ? 'spin-icon' : ''} />
            <span>Refresh</span>
          </button>
          
          <button onClick={() => navigate('/dashboard')} className="back-btn neon-glow-btn">
            <ArrowLeft size={16} /> Exit Admin
          </button>
        </div>
      </header>

      {/* Main Body */}
      <main className="admin-main">
        {/* Metric Cards Top Row */}
        <div className="admin-stats-grid">
          <div className="stat-card glass-panel stat-cyan">
            <div className="stat-header">
              <span className="stat-label">Total Registered Users</span>
              <Users size={22} className="stat-icon" />
            </div>
            <div className="stat-value">{stats.users}</div>
            <div className="stat-footer">
              <TrendingUp size={14} /> Active job seekers & admins
            </div>
          </div>

          <div className="stat-card glass-panel stat-purple">
            <div className="stat-header">
              <span className="stat-label">Total Interviews</span>
              <Video size={22} className="stat-icon" />
            </div>
            <div className="stat-value">{stats.interviews}</div>
            <div className="stat-footer">
              <Activity size={14} /> AI Mock sessions completed
            </div>
          </div>

          <div className="stat-card glass-panel stat-emerald">
            <div className="stat-header">
              <span className="stat-label">Resumes Analyzed</span>
              <FileText size={22} className="stat-icon" />
            </div>
            <div className="stat-value">{stats.resumes}</div>
            <div className="stat-footer">
              <CheckCircle2 size={14} /> Parsed for custom questions
            </div>
          </div>

          <div className="stat-card glass-panel stat-amber">
            <div className="stat-header">
              <span className="stat-label">Platform Avg Score</span>
              <Award size={22} className="stat-icon" />
            </div>
            <div className="stat-value">{stats.avgScore}<span className="stat-unit">%</span></div>
            <div className="stat-footer">
              <Sparkles size={14} /> Overall AI performance rating
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="admin-tabs-nav glass-panel">
          <button 
            className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <Activity size={16} /> Overview
          </button>
          <button 
            className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <Users size={16} /> Users ({users.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'interviews' ? 'active' : ''}`}
            onClick={() => setActiveTab('interviews')}
          >
            <Video size={16} /> Interviews ({interviews.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'resumes' ? 'active' : ''}`}
            onClick={() => setActiveTab('resumes')}
          >
            <FileText size={16} /> Resumes ({resumes.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'questions' ? 'active' : ''}`}
            onClick={() => setActiveTab('questions')}
          >
            <HelpCircle size={16} /> Question Bank ({questions.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'placement-gd' ? 'active' : ''}`}
            onClick={() => setActiveTab('placement-gd')}
            style={{ color: '#38bdf8' }}
          >
            <Shield size={16} /> Placement Cell GD ({gdBatchRecords.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'live-rtds' ? 'active' : ''}`}
            onClick={() => setActiveTab('live-rtds')}
            style={{ color: '#10b981' }}
          >
            <Radio size={16} /> Live RTDS Proctoring ({liveRtdsSessions.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={16} /> System Settings
          </button>
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="tab-content overview-grid">
            <div className="dash-card glass-panel flex-2">
              <div className="card-header-flex">
                <h3>Recent Platform Interviews</h3>
                <button className="text-link-btn" onClick={() => setActiveTab('interviews')}>View All</button>
              </div>

              {interviews.length === 0 ? (
                <div className="empty-state">
                  <AlertCircle size={32} />
                  <p>No interviews recorded on the platform yet.</p>
                </div>
              ) : (
                <div className="recent-list">
                  {interviews.slice(0, 5).map(item => (
                    <div key={item._id} className="recent-item glass-panel" onClick={() => setSelectedInterview(item)}>
                      <div className="item-user-info">
                        <div className="user-avatar-small">
                          {(item.userId?.name || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="user-name">{item.userId?.name || 'Anonymous User'}</div>
                          <div className="user-email">{item.userId?.email || 'N/A'}</div>
                        </div>
                      </div>
                      <div className="item-meta">
                        <span className="score-badge" style={{
                          backgroundColor: item.overallScore >= 70 ? 'rgba(34,197,94,0.15)' : 'rgba(234,179,8,0.15)',
                          color: item.overallScore >= 70 ? '#22c55e' : '#eab308'
                        }}>
                          {item.overallScore}% Score
                        </span>
                        <span className="item-date">{new Date(item.createdAt).toLocaleDateString()}</span>
                        <Eye size={16} className="action-icon-btn" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="dash-card glass-panel flex-1">
              <h3>System Quick Summary</h3>
              <div className="sys-summary-list">
                <div className="sys-summary-item">
                  <span>Admins Count</span>
                  <span className="badge-pill admin-badge">{users.filter(u => u.role === 'admin').length}</span>
                </div>
                <div className="sys-summary-item">
                  <span>Candidate Accounts</span>
                  <span className="badge-pill user-badge">{users.filter(u => u.role === 'user').length}</span>
                </div>
                <div className="sys-summary-item">
                  <span>Question Bank Items</span>
                  <span className="badge-pill q-badge">{questions.length} Qs</span>
                </div>
                <div className="sys-summary-item">
                  <span>Announcement Banner</span>
                  <span className={`badge-pill ${configData.isAnnouncementActive ? 'health-badge' : 'admin-badge'}`}>
                    {configData.isAnnouncementActive ? 'Active' : 'Disabled'}
                  </span>
                </div>
                <div className="sys-summary-item">
                  <span>AI Engine</span>
                  <span className="badge-pill ai-badge">Groq AI Engine Active</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: USERS MANAGEMENT */}
        {activeTab === 'users' && (
          <div className="tab-content">
            <div className="dash-card glass-panel">
              <div className="filter-bar">
                <div className="search-input-wrapper">
                  <Search size={18} className="search-icon" />
                  <input 
                    type="text" 
                    placeholder="Search users by name or email..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="admin-input"
                  />
                </div>

                <div className="filter-group">
                  <Filter size={16} />
                  <select 
                    value={userRoleFilter} 
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="admin-select"
                  >
                    <option value="all">All Roles</option>
                    <option value="user">Users Only</option>
                    <option value="admin">Admins Only</option>
                  </select>
                </div>

                <button className="export-btn glass-panel" onClick={() => handleExportCSV('users')}>
                  <Download size={16} /> Export Users CSV
                </button>
              </div>

              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User Info</th>
                      <th>Role</th>
                      <th>Interviews</th>
                      <th>Avg Score</th>
                      <th>Joined Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="text-center py-4">No users found matching filters.</td>
                      </tr>
                    ) : (
                      filteredUsers.map(u => (
                        <tr key={u._id}>
                          <td>
                            <div className="table-user-cell">
                              <div className="user-avatar">
                                {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                              </div>
                              <div>
                                <div className="font-semibold text-white">{u.name}</div>
                                <div className="text-sm text-dim">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className={`role-badge ${u.role}`}>
                              {u.role === 'admin' ? <Shield size={12} /> : <UserCheck size={12} />}
                              {u.role}
                            </span>
                          </td>
                          <td>{u.interviewCount || 0}</td>
                          <td>
                            <span className="score-pill">
                              {u.avgScore ? `${u.avgScore}%` : 'N/A'}
                            </span>
                          </td>
                          <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                          <td>
                            <div className="table-actions">
                              <button 
                                className="role-toggle-btn"
                                onClick={() => handleToggleRole(u._id, u.role)}
                                title={`Switch to ${u.role === 'admin' ? 'User' : 'Admin'}`}
                              >
                                Toggle Role
                              </button>
                              <button 
                                className="admin-delete-btn" 
                                onClick={() => handleDeleteUser(u._id, u.name)}
                                title="Delete user account"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: INTERVIEW RECORDS */}
        {activeTab === 'interviews' && (
          <div className="tab-content">
            <div className="dash-card glass-panel">
              <div className="filter-bar">
                <div className="search-input-wrapper">
                  <Search size={18} className="search-icon" />
                  <input 
                    type="text" 
                    placeholder="Search interviews by candidate name or email..."
                    value={interviewSearch}
                    onChange={(e) => setInterviewSearch(e.target.value)}
                    className="admin-input"
                  />
                </div>

                <button className="export-btn glass-panel" onClick={() => handleExportCSV('interviews')}>
                  <Download size={16} /> Export Interviews CSV
                </button>
              </div>

              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Overall Score</th>
                      <th>Questions</th>
                      <th>Session Date</th>
                      <th>Inspect</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInterviews.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="text-center py-4">No interview records found.</td>
                      </tr>
                    ) : (
                      filteredInterviews.map(i => (
                        <tr key={i._id}>
                          <td>
                            <div className="font-semibold text-white">{i.userId?.name || 'Unknown Candidate'}</div>
                            <div className="text-sm text-dim">{i.userId?.email || 'N/A'}</div>
                          </td>
                          <td>
                            <span className="score-badge-large" style={{
                              backgroundColor: i.overallScore >= 70 ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)',
                              color: i.overallScore >= 70 ? '#4ade80' : '#f87171'
                            }}>
                              {i.overallScore}%
                            </span>
                          </td>
                          <td>{i.questions ? i.questions.length : 0} Qs</td>
                          <td>{new Date(i.createdAt).toLocaleString()}</td>
                          <td>
                            <button 
                              className="view-btn glass-panel"
                              onClick={() => setSelectedInterview(i)}
                            >
                              <Eye size={14} /> View Transcript
                            </button>
                          </td>
                          <td>
                            <button 
                              className="admin-delete-btn"
                              onClick={() => handleDeleteInterview(i._id)}
                              title="Delete record"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: RESUMES LOG */}
        {activeTab === 'resumes' && (
          <div className="tab-content">
            <div className="dash-card glass-panel">
              <div className="filter-bar">
                <div className="search-input-wrapper">
                  <Search size={18} className="search-icon" />
                  <input 
                    type="text" 
                    placeholder="Search resumes by user name or file name..."
                    value={resumeSearch}
                    onChange={(e) => setResumeSearch(e.target.value)}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>File Name</th>
                      <th>Upload Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResumes.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="text-center py-4">No resumes uploaded yet.</td>
                      </tr>
                    ) : (
                      filteredResumes.map(r => (
                        <tr key={r._id}>
                          <td>
                            <div className="font-semibold text-white">{r.userId?.name || 'Unknown Candidate'}</div>
                            <div className="text-sm text-dim">{r.userId?.email || 'N/A'}</div>
                          </td>
                          <td>
                            <div className="file-name-cell">
                              <FileText size={16} className="text-accent" />
                              <span>{r.fileName || 'Resume Document'}</span>
                            </div>
                          </td>
                          <td>{new Date(r.uploadedAt).toLocaleString()}</td>
                          <td>
                            <button 
                              className="view-btn glass-panel"
                              onClick={() => setSelectedResume(r)}
                            >
                              <Eye size={14} /> View Content
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: QUESTION BANK MANAGER */}
        {activeTab === 'questions' && (
          <div className="tab-content">
            <div className="dash-card glass-panel">
              <div className="card-header-flex">
                <div>
                  <h3>Admin Custom Question Bank</h3>
                  <p className="modal-subtitle">Add & manage predefined questions for candidate practice</p>
                </div>
                <button 
                  className="add-q-btn neon-glow-btn"
                  onClick={() => setIsAddingQ(!isAddingQ)}
                >
                  <Plus size={16} /> {isAddingQ ? 'Cancel' : 'Add New Question'}
                </button>
              </div>

              {/* Form to Add Question */}
              {isAddingQ && (
                <form className="add-q-form glass-panel" onSubmit={handleAddQuestion}>
                  <h4>Create Custom Question</h4>
                  <div className="form-grid-3">
                    <div>
                      <label className="form-label">Category</label>
                      <select 
                        value={newQCategory} 
                        onChange={(e) => setNewQCategory(e.target.value)}
                        className="admin-select width-100"
                      >
                        <option value="Tech">Tech / Coding</option>
                        <option value="System Design">System Design</option>
                        <option value="HR & Behavioral">HR & Behavioral</option>
                        <option value="Management">Management</option>
                        <option value="General">General</option>
                      </select>
                    </div>

                    <div>
                      <label className="form-label">Target Role Title</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Frontend Developer"
                        value={newQRole}
                        onChange={(e) => setNewQRole(e.target.value)}
                        className="admin-input"
                      />
                    </div>

                    <div>
                      <label className="form-label">Difficulty</label>
                      <select 
                        value={newQDifficulty} 
                        onChange={(e) => setNewQDifficulty(e.target.value)}
                        className="admin-select width-100"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="form-label">Question Text</label>
                    <textarea 
                      placeholder="Type the full question prompt here..."
                      value={newQText}
                      onChange={(e) => setNewQText(e.target.value)}
                      className="admin-textarea"
                      rows={3}
                      required
                    />
                  </div>

                  <button type="submit" className="save-form-btn neon-glow-btn mt-3">
                    <Save size={16} /> Save to Question Bank
                  </button>
                </form>
              )}

              {/* Search Bar */}
              <div className="filter-bar mt-3">
                <div className="search-input-wrapper">
                  <Search size={18} className="search-icon" />
                  <input 
                    type="text" 
                    placeholder="Filter questions by text, category, or role..."
                    value={questionSearch}
                    onChange={(e) => setQuestionSearch(e.target.value)}
                    className="admin-input"
                  />
                </div>
              </div>

              {/* Questions List */}
              <div className="q-bank-list">
                {filteredQuestions.length === 0 ? (
                  <div className="empty-state">
                    <HelpCircle size={32} />
                    <p>No questions added to the bank yet. Click "Add New Question" above to create one!</p>
                  </div>
                ) : (
                  filteredQuestions.map(q => (
                    <div key={q._id} className="q-bank-item glass-panel">
                      <div className="q-bank-item-header">
                        <span className="q-cat-pill">{q.category}</span>
                        <span className="q-role-pill">{q.roleTitle}</span>
                        <span className={`q-diff-pill ${q.difficulty.toLowerCase()}`}>{q.difficulty}</span>
                      </div>

                      <p className="q-bank-text">{q.questionText}</p>

                      <div className="q-bank-footer">
                        <span className="q-date">Added: {new Date(q.createdAt).toLocaleDateString()}</span>
                        <button 
                          className="admin-delete-btn"
                          onClick={() => handleDeleteQuestion(q._id)}
                          title="Delete Question"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: SYSTEM SETTINGS */}
        {activeTab === 'settings' && (
          <div className="tab-content">
            <div className="dash-card glass-panel max-w-700">
              <div className="card-header-flex">
                <div>
                  <h3>System Settings & Platform Notice</h3>
                  <p className="modal-subtitle">Configure AI parameters, global announcements, and exports</p>
                </div>
              </div>

              {saveSuccessMsg && (
                <div className="save-alert glass-panel">
                  <Check size={18} /> {saveSuccessMsg}
                </div>
              )}

              <form onSubmit={handleSaveConfig} className="settings-form">
                {/* Announcement Section */}
                <div className="setting-section glass-panel">
                  <div className="setting-header">
                    <Megaphone size={20} className="text-accent" />
                    <div>
                      <h4>Global Announcement Banner</h4>
                      <p className="text-dim text-sm">Displays notice across all candidate dashboards</p>
                    </div>
                  </div>

                  <div className="toggle-wrapper mt-3">
                    <label className="switch-label">
                      <span>Enable Announcement Banner</span>
                      <input 
                        type="checkbox"
                        checked={configData.isAnnouncementActive}
                        onChange={(e) => setConfigData({ ...configData, isAnnouncementActive: e.target.checked })}
                      />
                    </label>
                  </div>

                  <div className="mt-3">
                    <label className="form-label">Banner Text</label>
                    <input 
                      type="text"
                      placeholder="e.g. 🎉 Platform updated with instant Groq AI Evaluation!"
                      value={configData.announcementText}
                      onChange={(e) => setConfigData({ ...configData, announcementText: e.target.value })}
                      className="admin-input"
                    />
                  </div>
                </div>

                {/* AI Configuration Section */}
                <div className="setting-section glass-panel mt-3">
                  <div className="setting-header">
                    <Sliders size={20} className="text-accent" />
                    <div>
                      <h4>AI Interview Parameters</h4>
                      <p className="text-dim text-sm">Tune question defaults and AI evaluation style</p>
                    </div>
                  </div>

                  <div className="form-grid-2 mt-3">
                    <div>
                      <label className="form-label">Default Questions per Session</label>
                      <select 
                        value={configData.maxQuestionsDefault}
                        onChange={(e) => setConfigData({ ...configData, maxQuestionsDefault: Number(e.target.value) })}
                        className="admin-select width-100"
                      >
                        <option value={3}>3 Questions (Fast)</option>
                        <option value={5}>5 Questions (Standard)</option>
                        <option value={10}>10 Questions (Comprehensive)</option>
                      </select>
                    </div>

                    <div>
                      <label className="form-label">AI Evaluation Strictness</label>
                      <select 
                        value={configData.aiEvaluationMode}
                        onChange={(e) => setConfigData({ ...configData, aiEvaluationMode: e.target.value })}
                        className="admin-select width-100"
                      >
                        <option value="Lenient">Lenient (Encouraging)</option>
                        <option value="Balanced">Balanced (Standard AI)</option>
                        <option value="Strict">Strict (Harsh Technical Examiner)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <button type="submit" className="save-form-btn neon-glow-btn mt-4">
                  <Save size={16} /> Save Configuration
                </button>
              </form>

              {/* Data Export Center */}
              <div className="export-center-box glass-panel mt-4">
                <h4>📥 Export Platform Data Reports</h4>
                <p className="text-dim text-sm">Download formatted CSV reports for offline analysis or HR management</p>
                
                <div className="export-btns-flex mt-3">
                  <button className="export-btn glass-panel" onClick={() => handleExportCSV('users')}>
                    <Download size={16} /> Download Users List (.CSV)
                  </button>
                  <button className="export-btn glass-panel" onClick={() => handleExportCSV('interviews')}>
                    <Download size={16} /> Download Interviews Report (.CSV)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: PLACEMENT CELL GD PORTAL */}
        {activeTab === 'placement-gd' && (
          <div className="tab-content">
            <div className="dash-card glass-panel width-100">
              <div className="card-header-flex">
                <div>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <Shield size={22} color="#38bdf8" /> College Placement Cell (GD Drives Portal)
                  </h3>
                  <p className="modal-subtitle">
                    Batch Group Discussion evaluation scores, 2-minute slot tracking, and corporate HR shortlists
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button 
                    onClick={() => window.open(apiUrl('/api/gd/admin/export-csv'), '_blank')} 
                    className="export-btn glass-panel"
                    style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.1))', borderColor: 'rgba(16, 185, 129, 0.4)', color: '#34d399' }}
                  >
                    <Download size={16} /> Export Batch CSV for HR
                  </button>
                </div>
              </div>

              {/* Placement Stats Ribbon */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '1.25rem', marginBottom: '1.5rem' }}>
                <div className="glass-panel" style={{ padding: '1rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Total Evaluated Students</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#f8fafc', marginTop: '0.2rem' }}>{gdBatchRecords.length}</div>
                </div>
                <div className="glass-panel" style={{ padding: '1rem', borderRadius: '12px', border: '1px solid rgba(16, 185, 129, 0.3)', background: 'rgba(16, 185, 129, 0.1)' }}>
                  <div style={{ fontSize: '0.8rem', color: '#34d399' }}>Shortlisted for HR Round</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#34d399', marginTop: '0.2rem' }}>
                    {gdBatchRecords.filter(r => r.placementVerdict === 'SHORTLISTED_FOR_HR').length}
                  </div>
                </div>
                <div className="glass-panel" style={{ padding: '1rem', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.3)', background: 'rgba(245, 158, 11, 0.1)' }}>
                  <div style={{ fontSize: '0.8rem', color: '#fbbf24' }}>Borderline / Under Review</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#fbbf24', marginTop: '0.2rem' }}>
                    {gdBatchRecords.filter(r => r.placementVerdict === 'BORDERLINE_REVIEW').length}
                  </div>
                </div>
                <div className="glass-panel" style={{ padding: '1rem', borderRadius: '12px', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                  <div style={{ fontSize: '0.8rem', color: '#38bdf8' }}>Avg Placement GD Score</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#38bdf8', marginTop: '0.2rem' }}>
                    {gdBatchRecords.length > 0 ? (gdBatchRecords.reduce((a, b) => a + (b.overallScore || 0), 0) / gdBatchRecords.length).toFixed(1) : '0.0'} / 10
                  </div>
                </div>
              </div>

              {/* Search Filter Strip */}
              <div style={{ marginBottom: '1.25rem', position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  placeholder="Filter by Student Name, Roll No, Branch (CSE/IT), or Company Track..."
                  value={gdSearch}
                  onChange={(e) => setGdSearch(e.target.value)}
                  className="admin-input"
                  style={{ paddingLeft: '2.5rem', width: '100%', boxSizing: 'border-box' }}
                />
              </div>

              {/* Batch Table */}
              <div className="table-responsive">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Roll No</th>
                      <th>Candidate Name</th>
                      <th>Department</th>
                      <th>Company Drive</th>
                      <th>GD Topic</th>
                      <th>Slot Utilized</th>
                      <th>WPM</th>
                      <th>Score</th>
                      <th>Placement Verdict</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gdBatchRecords
                      .filter(r => {
                        const q = gdSearch.toLowerCase();
                        return (r.candidateName || '').toLowerCase().includes(q) ||
                          (r.collegeRollNo || '').toLowerCase().includes(q) ||
                          (r.department || '').toLowerCase().includes(q) ||
                          (r.companyDrive || '').toLowerCase().includes(q);
                      })
                      .map((rec, i) => (
                        <tr key={rec.sessionId || i}>
                          <td><strong>{rec.collegeRollNo || 'N/A'}</strong></td>
                          <td>{rec.candidateName}</td>
                          <td><span className="badge badge-purple">{rec.department || 'CSE'}</span></td>
                          <td><span className="badge badge-cyan">{rec.companyDrive}</span></td>
                          <td style={{ maxWidth: '240px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {rec.topic}
                          </td>
                          <td>
                            <strong style={{ color: rec.timeUtilizationPercent >= 75 ? '#34d399' : '#fbbf24' }}>
                              {rec.timeUtilizationPercent}%
                            </strong> ({rec.speakingTimeSeconds}s)
                          </td>
                          <td>{rec.wpm}</td>
                          <td>
                            <span style={{ fontWeight: '800', color: rec.overallScore >= 7.5 ? '#34d399' : rec.overallScore >= 5.5 ? '#fbbf24' : '#f87171' }}>
                              {Number(rec.overallScore).toFixed(1)} / 10
                            </span>
                          </td>
                          <td>
                            <span style={{
                              fontSize: '0.75rem', fontWeight: '800', padding: '0.25rem 0.6rem', borderRadius: '6px',
                              background: rec.placementVerdict === 'SHORTLISTED_FOR_HR' ? 'rgba(16, 185, 129, 0.2)' : rec.placementVerdict === 'BORDERLINE_REVIEW' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                              color: rec.placementVerdict === 'SHORTLISTED_FOR_HR' ? '#34d399' : rec.placementVerdict === 'BORDERLINE_REVIEW' ? '#fbbf24' : '#f87171',
                              border: rec.placementVerdict === 'SHORTLISTED_FOR_HR' ? '1px solid rgba(16, 185, 129, 0.4)' : rec.placementVerdict === 'BORDERLINE_REVIEW' ? '1px solid rgba(245, 158, 11, 0.4)' : '1px solid rgba(239, 68, 68, 0.4)'
                            }}>
                              {rec.placementVerdict === 'SHORTLISTED_FOR_HR' ? 'SHORTLISTED' : rec.placementVerdict === 'BORDERLINE_REVIEW' ? 'BORDERLINE' : 'NEEDS PRACTICE'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    {gdBatchRecords.length === 0 && (
                      <tr>
                        <td colSpan="9" style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
                          No students have completed GD assessment rounds yet. They can take GDs in the GD Arena.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: LIVE RTDS PROCTORING MONITOR */}
        {activeTab === 'live-rtds' && (
          <div className="tab-content">
            <div className="dash-card glass-panel">
              <div className="card-header-flex">
                <div>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Radio size={20} color="#10b981" /> Real-Time Data Stream (RTDS) Proctoring Monitor
                  </h3>
                  <p className="modal-subtitle">
                    Live Socket.IO telemetry from MediaPipe FaceLandmarker, ObjectDetector &amp; YOLOv8 Vision Engine ({rtdsStatus})
                  </p>
                </div>
                <span className="badge badge-cyan">{liveRtdsSessions.length} Active Session(s)</span>
              </div>

              {liveRtdsSessions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#94a3b8' }}>
                  <Radio size={36} opacity={0.35} style={{ marginBottom: '0.6rem' }} />
                  <p>No active interviews streaming right now. Start an interview or WebRTC room to see live telemetry here.</p>
                </div>
              ) : (
                <div className="table-responsive" style={{ marginTop: '1rem' }}>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Candidate</th>
                        <th>Vision Engine</th>
                        <th>Eye Contact</th>
                        <th>Integrity</th>
                        <th>Tabs</th>
                        <th>Face Alerts</th>
                        <th>Phone / Multi-Person</th>
                        <th>Emotion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liveRtdsSessions.map((sess) => (
                        <tr key={sess.socketId}>
                          <td>
                            <div className="font-semibold text-white">{sess.candidateName}</div>
                            <div className="text-xs text-dim">{sess.email || sess.userId}</div>
                          </td>
                          <td><span className="badge badge-purple">{sess.visionEngine || 'MediaPipe'}</span></td>
                          <td><strong>{sess.eyeContactScore ?? 100}%</strong></td>
                          <td>
                            <strong style={{ color: (sess.integrityScore ?? 100) >= 85 ? '#34d399' : '#fbbf24' }}>
                              {sess.integrityScore ?? 100}%
                            </strong>
                          </td>
                          <td>{sess.tabSwitches || 0}</td>
                          <td>{sess.faceMissingAlerts || 0}</td>
                          <td>{sess.phoneDetections || 0} / {sess.multiPersonAlerts || 0}</td>
                          <td>{sess.currentEmotion || 'neutral'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* MODAL 1: INTERVIEW DETAILS INSPECTOR */}
      {selectedInterview && (
        <div className="admin-modal-overlay" onClick={() => setSelectedInterview(null)}>
          <div className="admin-modal-content glass-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Interview Transcript & AI Audit</h2>
                <p className="modal-subtitle">
                  Candidate: {selectedInterview.userId?.name || 'Unknown'} ({selectedInterview.userId?.email})
                </p>
              </div>
              <button className="close-modal-btn" onClick={() => setSelectedInterview(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="modal-summary-banner glass-panel">
                <div className="summary-stat">
                  <span className="summary-label">Overall Performance Score</span>
                  <span className="summary-value" style={{
                    color: selectedInterview.overallScore >= 70 ? '#4ade80' : '#f87171'
                  }}>
                    {selectedInterview.overallScore}%
                  </span>
                </div>
                <div className="summary-stat">
                  <span className="summary-label">Date Taken</span>
                  <span className="summary-value-text">{new Date(selectedInterview.createdAt).toLocaleString()}</span>
                </div>
                {selectedInterview.fullVideoUrl && (
                  <div className="summary-stat">
                    <span className="summary-label">Video Recording</span>
                    <a href={selectedInterview.fullVideoUrl.startsWith('http') ? selectedInterview.fullVideoUrl : `${API_BASE_URL}${selectedInterview.fullVideoUrl}`} target="_blank" rel="noreferrer" className="text-link-btn">
                      Watch Video
                    </a>
                  </div>
                )}
              </div>

              <h3 className="modal-section-title">Question Breakdown ({selectedInterview.questions?.length || 0})</h3>
              
              <div className="modal-questions-list">
                {selectedInterview.questions && selectedInterview.questions.map((q, idx) => (
                  <div key={idx} className="modal-q-card glass-panel">
                    <div className="q-card-header">
                      <span className="q-index">Q{idx + 1}</span>
                      <span className="q-text">{q.questionText}</span>
                      <span className="q-score">{q.score}% Score</span>
                    </div>

                    <div className="q-card-body">
                      <div className="q-sub-block">
                        <strong>User Answer:</strong>
                        <p>{q.userAnswer || 'No answer provided.'}</p>
                      </div>

                      {q.feedback && (
                        <div className="q-sub-block feedback-block">
                          <strong>AI Evaluation & Feedback:</strong>
                          <p>{q.feedback}</p>
                        </div>
                      )}

                      <div className="q-metrics-row">
                        <span>WPM: {q.wpm || 0}</span>
                        <span>Filler Words: {q.fillerWords || 0}</span>
                        <span>Difficulty: {q.difficulty || 'Medium'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: RESUME VIEW CONTENT */}
      {selectedResume && (
        <div className="admin-modal-overlay" onClick={() => setSelectedResume(null)}>
          <div className="admin-modal-content glass-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Extracted Resume Content</h2>
                <p className="modal-subtitle">
                  Candidate: {selectedResume.userId?.name || 'Unknown'} ({selectedResume.userId?.email})
                </p>
              </div>
              <button className="close-modal-btn" onClick={() => setSelectedResume(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="resume-meta-box glass-panel">
                <span><strong>File Name:</strong> {selectedResume.fileName || 'Resume.pdf'}</span>
                <span><strong>Uploaded:</strong> {new Date(selectedResume.uploadedAt).toLocaleString()}</span>
              </div>

              <div className="resume-text-container glass-panel">
                <pre>{selectedResume.resumeText || 'No text extracted.'}</pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
