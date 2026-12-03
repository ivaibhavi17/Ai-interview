import { useState } from 'react';
import axios from 'axios';
import { X, Key, Eye, EyeOff } from 'lucide-react';
import { apiUrl } from '../config/api';

function ChangePasswordModal({ onClose }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        apiUrl('/api/auth/change-password'),
        { newPassword },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSuccess(res.data.message || 'Password updated successfully!');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  const inputType = showPasswords ? 'text' : 'password';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(2, 6, 23, 0.78)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '1rem',
        zIndex: 2000
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '420px',
          padding: '2rem',
          borderRadius: '18px',
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid rgba(129, 140, 248, 0.35)',
          boxShadow: '0 24px 55px rgba(0, 0, 0, 0.6)',
          color: '#f8fafc',
          textAlign: 'left',
          boxSizing: 'border-box'
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '8px',
            width: '32px',
            height: '32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#cbd5e1',
            cursor: 'pointer'
          }}
        >
          <X size={18} />
        </button>

        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', margin: '0 0 0.4rem 0', fontSize: '1.35rem', color: '#ffffff' }}>
          <Key size={22} color="#a855f7" /> Change Password
        </h2>
        <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.86rem', color: '#94a3b8' }}>
          Enter your new password below (minimum 6 characters).
        </p>

        {error && (
          <div style={{
            color: '#fca5a5',
            background: 'rgba(239, 68, 68, 0.16)',
            border: '1px solid rgba(248, 113, 113, 0.4)',
            padding: '0.65rem 0.85rem',
            borderRadius: '10px',
            marginBottom: '1rem',
            fontSize: '0.88rem',
            fontWeight: '600'
          }}>
            {error}
          </div>
        )}
        {success && (
          <div style={{
            color: '#34d399',
            background: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(52, 211, 153, 0.4)',
            padding: '0.65rem 0.85rem',
            borderRadius: '10px',
            marginBottom: '1rem',
            fontSize: '0.88rem',
            fontWeight: '600'
          }}>
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div>
            <label htmlFor="newPassword" style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.85rem', fontWeight: '600', color: '#cbd5e1' }}>
              New Password
            </label>
            <input
              id="newPassword"
              type={inputType}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              required
              disabled={loading}
              className="profile-edit-input"
              style={{ width: '100%', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label htmlFor="confirmPassword" style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.85rem', fontWeight: '600', color: '#cbd5e1' }}>
              Confirm New Password
            </label>
            <input
              id="confirmPassword"
              type={inputType}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              required
              disabled={loading}
              className="profile-edit-input"
              style={{ width: '100%', boxSizing: 'border-box' }}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords(prev => !prev)}
            style={{
              alignSelf: 'flex-start',
              background: 'none',
              border: 'none',
              padding: 0,
              color: '#a5b4fc',
              fontSize: '0.82rem',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
          >
            {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
            {showPasswords ? 'Hide Passwords' : 'Show Passwords'}
          </button>

          <button
            type="submit"
            disabled={loading}
            className="profile-save-btn"
            style={{ width: '100%', justifyContent: 'center', padding: '0.8rem', marginTop: '0.25rem' }}
          >
            <Key size={16} /> {loading ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default ChangePasswordModal;
