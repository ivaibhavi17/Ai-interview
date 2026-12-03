import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Trophy, Award, Medal, ArrowLeft, Star, Users, Flame } from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { apiUrl } from '../config/api';
import './Leaderboard.css';

function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const res = await axios.get(apiUrl('/api/interview/leaderboard'));
      setLeaderboard(res.data);
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="leaderboard-shell" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <AnimatedBackground />
        <div style={{ color: 'var(--text-h)', fontWeight: '600', zIndex: 1 }}>Loading Candidate Leaderboard...</div>
      </div>
    );
  }

  return (
    <div className="leaderboard-shell">
      <AnimatedBackground />
      <header className="dash-header glass-header">
        <div className="dash-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Trophy size={24} color="#f59e0b" />
          Candidate Leaderboard
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <ThemeToggleButton />
          <button onClick={() => navigate('/dashboard')} className="dash-logout-btn">
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
        </div>
      </header>

      <main className="leaderboard-main">
        <div className="leaderboard-hero glass-panel stagger-1">
          <div className="trophy-icon-wrapper">
            <Trophy size={48} color="#f59e0b" />
          </div>
          <h1 className="leaderboard-title">Top Performance Rankings</h1>
          <p className="leaderboard-sub">
            Recognizing candidates with the highest average mock interview accuracy and dedication.
          </p>
        </div>

        <div className="leaderboard-table-card glass-panel stagger-2">
          {leaderboard.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-sub)' }}>
              <Users size={48} opacity={0.3} style={{ marginBottom: '1rem' }} />
              <h3>No rankings calculated yet.</h3>
              <p>Complete mock interviews to claim top spots on the leaderboard!</p>
            </div>
          ) : (
            <table className="lb-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Candidate</th>
                  <th>Total Practice</th>
                  <th>Average Score</th>
                  <th>Best Score</th>
                  <th>Tier</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((item, idx) => {
                  const rank = idx + 1;
                  let badge = null;
                  let tierClass = 'tier-bronze';
                  let tierLabel = 'Bronze';

                  if (rank === 1) {
                    badge = <Medal size={20} color="#f59e0b" />;
                    tierClass = 'tier-gold';
                    tierLabel = '🥇 Gold Tier';
                  } else if (rank === 2) {
                    badge = <Medal size={20} color="#94a3b8" />;
                    tierClass = 'tier-silver';
                    tierLabel = '🥈 Silver Tier';
                  } else if (rank === 3) {
                    badge = <Medal size={20} color="#b45309" />;
                    tierClass = 'tier-bronze';
                    tierLabel = '🥉 Bronze Tier';
                  } else if (item.avgScore >= 80) {
                    tierClass = 'tier-gold';
                    tierLabel = '⭐ Top Performer';
                  }

                  return (
                    <tr key={item.userId || idx} className={`lb-row rank-${rank}`}>
                      <td className="lb-rank-col">
                        <span className={`rank-number r-${rank}`}>
                          {badge || `#${rank}`}
                        </span>
                      </td>
                      <td className="lb-user-col">
                        <div className="lb-user-avatar">
                          {item.name ? item.name.charAt(0).toUpperCase() : 'C'}
                        </div>
                        <div className="lb-user-info">
                          <div className="lb-user-name">{item.name || 'Candidate'}</div>
                          <div className="lb-user-email">{item.email}</div>
                        </div>
                      </td>
                      <td>
                        <span className="lb-interviews-tag">
                          <Flame size={14} color="#f59e0b" /> {item.totalInterviews} sessions
                        </span>
                      </td>
                      <td>
                        <span className="lb-score-val" style={{ color: item.avgScore >= 80 ? '#10b981' : '#f59e0b' }}>
                          {item.avgScore}%
                        </span>
                      </td>
                      <td>
                        <span className="lb-best-val">{item.bestScore}%</span>
                      </td>
                      <td>
                        <span className={`tier-badge ${tierClass}`}>{tierLabel}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}

export default Leaderboard;
