import { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { UserCheck } from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import AudioWaveform from '../components/AudioWaveform';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { apiUrl } from '../config/api';
import './Auth.css';

function Signup() {
    const [formData, setFormData] = useState({ name: '', email: '', password: '' });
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
        setLoading(true);
        try {
            const payload = {
                name: formData.name.trim(),
                email: formData.email.trim().toLowerCase(),
                password: formData.password
            };
            const res = await axios.post(apiUrl('/api/auth/signup'), payload);
            if (res.data?.token) {
                localStorage.setItem('token', res.data.token);
                localStorage.setItem('user', JSON.stringify(res.data.user));
                navigate('/dashboard');
            } else {
                navigate('/login', { state: { email: payload.email } });
            }
        } catch (err) {
            setError(err.response?.data?.message || err.response?.data?.error || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleGuestLogin = async () => {
        setError('');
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
                    <p className="auth-eyebrow">Get started</p>
                    <h1 className="auth-headline">Practice before it counts.</h1>
                    <p className="auth-subcopy">
                        Upload your resume, answer questions built around it, and get
                        scored on confidence, clarity, and content — before the real thing.
                    </p>
                    <div style={{ marginTop: '1.5rem' }}>
                        <AudioWaveform active={true} color="#ffffff" barCount={16} />
                    </div>
                </div>

                <div className="auth-side-foot">
                    No email verification needed — jump straight into practice.
                </div>
            </div>

            <div className="auth-form-side" style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '1.25rem', right: '1.25rem', zIndex: 5 }}>
                    <ThemeToggleButton />
                </div>

                <div className="auth-card">
                    <h2 className="auth-card-title">Create your account</h2>
                    <p className="auth-card-sub">Takes less than a minute — or continue as a guest.</p>

                    {error && <div className="auth-error">{error}</div>}

                    <form onSubmit={handleSubmit}>
                        <div className="auth-field">
                            <label className="auth-label" htmlFor="name">Full name</label>
                            <input
                                id="name"
                                className="auth-input"
                                type="text"
                                name="name"
                                placeholder="Vaibhavi Makwana"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                disabled={loading || guestLoading}
                            />
                        </div>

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
                                placeholder="At least 6 characters"
                                value={formData.password}
                                onChange={handleChange}
                                required
                                minLength={6}
                                disabled={loading || guestLoading}
                            />
                        </div>

                        <button className="auth-submit" type="submit" disabled={loading || guestLoading}>
                            {loading ? 'Creating Account…' : 'Create Account'}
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
                        Already have an account? <Link to="/login">Log in</Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default Signup;
