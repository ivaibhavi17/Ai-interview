import { useState } from 'react';
import axios from 'axios';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { UserCheck } from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import AudioWaveform from '../components/AudioWaveform';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { apiUrl } from '../config/api';
import './Auth.css';

function Login() {
    const location = useLocation();
    const [formData, setFormData] = useState({
        email: location.state?.email || '',
        password: ''
    });
    const [statusMessage, setStatusMessage] = useState(location.state?.verifiedMessage || '');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [guestLoading, setGuestLoading] = useState(false);
    const navigate = useNavigate();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setStatusMessage('');
        setLoading(true);
        try {
            const cleanEmail = formData.email.trim().toLowerCase();
            const res = await axios.post(apiUrl('/api/auth/login'), {
                email: cleanEmail,
                password: formData.password
            });

            if (res.data?.token) {
                localStorage.setItem('token', res.data.token);
                localStorage.setItem('user', JSON.stringify(res.data.user));
                navigate('/dashboard');
            } else {
                setError('Unexpected response from server. Please try again.');
            }
        } catch (err) {
            setError(err.response?.data?.message || err.response?.data?.error || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleGuestLogin = async () => {
        setError('');
        setStatusMessage('');
        setGuestLoading(true);
        try {
            const res = await axios.post(apiUrl('/api/auth/guest'));
            if (res.data?.token) {
                localStorage.setItem('token', res.data.token);
                localStorage.setItem('user', JSON.stringify(res.data.user));
                navigate('/dashboard');
            } else {
                setError('Could not start guest session. Please try again.');
            }
        } catch (err) {
            setError(err.response?.data?.message || err.response?.data?.error || 'Could not start guest session. Please try again.');
        } finally {
            setGuestLoading(false);
        }
    };

    return (
        <div className="auth-shell">
            <AnimatedBackground />
            <div className="auth-side">
                <div className="auth-brand">
                    <span className="auth-live-dot" />
                    Mock Interview Assistant
                </div>

                <div className="auth-side-copy">
                    <p className="auth-eyebrow">Welcome back</p>
                    <h1 className="auth-headline">Ready when you are.</h1>
                    <p className="auth-subcopy">
                        Pick up where you left off — your resume, your questions, and your
                        past scores are all waiting on your dashboard.
                    </p>
                    <div style={{ marginTop: '1.5rem' }}>
                        <AudioWaveform active={true} color="#ffffff" barCount={16} />
                    </div>
                </div>

                <div className="auth-side-foot">
                    Start practicing immediately with an account or as a guest.
                </div>
            </div>

            <div className="auth-form-side" style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '1.25rem', right: '1.25rem', zIndex: 5 }}>
                    <ThemeToggleButton />
                </div>

                <div className="auth-card">
                    <h2 className="auth-card-title">Log in</h2>
                    <p className="auth-card-sub">Enter your email and password, or jump straight in as a guest.</p>

                    {error && <div className="auth-error">{error}</div>}
                    {statusMessage && !error && (
                        <div className="otp-status-banner">{statusMessage}</div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="auth-field">
                            <label className="auth-label" htmlFor="email">Email</label>
                            <input
                                id="email"
                                className="auth-input"
                                type="email"
                                name="email"
                                placeholder="you@example.com"
                                value={formData.email}
                                onChange={handleChange}
                                required
                                disabled={loading || guestLoading}
                            />
                        </div>

                        <div className="auth-field">
                            <label className="auth-label" htmlFor="password">Password</label>
                            <input
                                id="password"
                                className="auth-input"
                                type="password"
                                name="password"
                                placeholder="••••••••"
                                value={formData.password}
                                onChange={handleChange}
                                required
                                disabled={loading || guestLoading}
                            />
                        </div>

                        <button className="auth-submit" type="submit" disabled={loading || guestLoading}>
                            {loading ? 'Logging in…' : 'Log in'}
                        </button>
                    </form>

                    <div className="auth-divider"><span>or</span></div>

                    <button
                        type="button"
                        className="auth-guest-btn"
                        onClick={handleGuestLogin}
                        disabled={loading || guestLoading}
                    >
                        <UserCheck size={17} />
                        {guestLoading ? 'Starting Guest Session…' : 'Continue as Guest'}
                    </button>

                    <p className="auth-switch">
                        Don't have an account? <Link to="/signup">Create one</Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default Login;
