import { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Mail, ArrowLeft } from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import AudioWaveform from '../components/AudioWaveform';
import ThemeToggleButton from '../components/ThemeToggleButton';
import OtpInput from '../components/OtpInput';
import { apiUrl } from '../config/api';
import './Auth.css';

function Signup() {
    const [formData, setFormData] = useState({ name: '', email: '', password: '' });
    const [step, setStep] = useState('signup'); // 'signup' | 'verify-email'
    const [otpToken, setOtpToken] = useState('');
    const [maskedEmail, setMaskedEmail] = useState('');
    const [deliveryMethod, setDeliveryMethod] = useState('email');
    const [devOtp, setDevOtp] = useState('');
    const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
    const [expiresIn, setExpiresIn] = useState(0);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [statusMessage, setStatusMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        if (step !== 'verify-email') return undefined;
        const timer = setInterval(() => {
            setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
            setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [step]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const applyVerifySession = (data) => {
        setOtpToken(data.otpToken);
        setMaskedEmail(data.maskedEmail || formData.email.trim().toLowerCase());
        setDeliveryMethod(data.deliveryMethod || 'email');
        setDevOtp(data.devOtp || '');
        setOtpDigits(['', '', '', '', '', '']);
        setExpiresIn(data.expiresInSeconds || 300);
        setResendCooldown(30);
        setStatusMessage(data.message || 'Verification OTP sent.');
        setStep('verify-email');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setStatusMessage('');
        setLoading(true);
        try {
            const payload = {
                name: formData.name.trim(),
                email: formData.email.trim().toLowerCase(),
                password: formData.password
            };
            const res = await axios.post(apiUrl('/api/auth/signup'), payload);
            if (res.data?.requiresEmailVerification && res.data?.otpToken) {
                applyVerifySession(res.data);
            } else {
                navigate('/login', { state: { email: payload.email } });
            }
        } catch (err) {
            setError(err.response?.data?.message || err.response?.data?.error || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyEmail = async (e) => {
        e.preventDefault();
        setError('');
        const otp = otpDigits.join('');
        if (otp.length !== 6) {
            setError('Please enter all 6 digits of your verification code.');
            return;
        }
        setLoading(true);
        try {
            const res = await axios.post(apiUrl('/api/auth/verify-email'), { otpToken, otp });
            navigate('/login', {
                state: {
                    email: formData.email.trim().toLowerCase(),
                    verifiedMessage: res.data?.message || 'Email verified! Please log in.'
                }
            });
        } catch (err) {
            setError(err.response?.data?.message || 'Verification failed. Please check the code.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendVerifyEmail = async () => {
        if (resendCooldown > 0 || resending) return;
        setError('');
        setStatusMessage('');
        setResending(true);
        try {
            const res = await axios.post(apiUrl('/api/auth/resend-verify-email'), { otpToken });
            applyVerifySession(res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Could not resend verification code.');
        } finally {
            setResending(false);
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
                    Email verification keeps your interview portfolio secure.
                </div>
            </div>

            <div className="auth-form-side" style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '1.25rem', right: '1.25rem', zIndex: 5 }}>
                    <ThemeToggleButton />
                </div>

                <div className="auth-card">
                    {step === 'signup' ? (
                        <>
                            <h2 className="auth-card-title">Create your account</h2>
                            <p className="auth-card-sub">Takes less than a minute. We will verify your email via OTP.</p>

                            {error && <div className="auth-error">{error}</div>}

                            <form onSubmit={handleSubmit}>
                                <div className="auth-field">
                                    <label className="auth-label" htmlFor="name">Full name</label>
                                    <input
                                        id="name"
                                        className="auth-input"
                                        type="text"
                                        name="name"
                                        placeholder="Manthan Makwana"
                                        value={formData.name}
                                        onChange={handleChange}
                                        required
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
                                    />
                                </div>

                                <button className="auth-submit" type="submit" disabled={loading}>
                                    {loading ? 'Sending Verification OTP…' : 'Create Account & Verify Email'}
                                </button>
                            </form>

                            <p className="auth-switch">
                                Already have an account? <Link to="/login">Log in</Link>
                            </p>
                        </>
                    ) : (
                        <>
                            <div className="otp-header-badge">
                                <ShieldCheck size={16} />
                                <span>Email Verification</span>
                            </div>
                            <h2 className="auth-card-title">Verify Your Email</h2>
                            <p className="auth-card-sub" style={{ marginBottom: '1.25rem' }}>
                                <Mail size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '5px' }} />
                                Enter the 6-digit code sent to <strong>{maskedEmail}</strong>
                            </p>

                            {error && <div className="auth-error">{error}</div>}
                            {statusMessage && !error && (
                                <div className="otp-status-banner">{statusMessage}</div>
                            )}

                            <form onSubmit={handleVerifyEmail}>
                                <OtpInput
                                    digits={otpDigits}
                                    onChangeDigits={setOtpDigits}
                                    expiresIn={expiresIn}
                                    resendCooldown={resendCooldown}
                                    onResend={handleResendVerifyEmail}
                                    resending={resending}
                                    disabled={loading}
                                    deliveryMethod={deliveryMethod}
                                    devOtp={devOtp}
                                />

                                <button
                                    className="auth-submit"
                                    type="submit"
                                    disabled={loading || otpDigits.join('').length !== 6 || expiresIn === 0}
                                >
                                    {loading ? 'Verifying…' : 'Verify Email & Continue'}
                                </button>
                            </form>

                            <button
                                type="button"
                                className="otp-back-btn"
                                onClick={() => {
                                    setStep('signup');
                                    setError('');
                                    setStatusMessage('');
                                }}
                                disabled={loading}
                            >
                                <ArrowLeft size={14} /> Edit Signup Details
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default Signup;
