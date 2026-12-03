import { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { ShieldCheck, Mail, ArrowLeft, KeyRound } from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import AudioWaveform from '../components/AudioWaveform';
import ThemeToggleButton from '../components/ThemeToggleButton';
import OtpInput from '../components/OtpInput';
import { apiUrl } from '../config/api';
import './Auth.css';

function Login() {
    const location = useLocation();
    const [formData, setFormData] = useState({
        email: location.state?.email || '',
        password: ''
    });
    // 'credentials' | 'otp' | 'verify-email' | 'forgot-email' | 'forgot-reset'
    const [step, setStep] = useState('credentials');
    const [otpToken, setOtpToken] = useState('');
    const [maskedEmail, setMaskedEmail] = useState('');
    const [deliveryMethod, setDeliveryMethod] = useState('email');
    const [devOtp, setDevOtp] = useState('');
    const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
    const [expiresIn, setExpiresIn] = useState(0);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [forgotEmail, setForgotEmail] = useState(location.state?.email || '');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [statusMessage, setStatusMessage] = useState(location.state?.verifiedMessage || '');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const navigate = useNavigate();

    const isOtpScreen = step === 'otp' || step === 'verify-email' || step === 'forgot-reset';

    useEffect(() => {
        if (!isOtpScreen) return undefined;
        const timer = setInterval(() => {
            setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
            setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [isOtpScreen]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const applyOtpSessionResponse = (data, nextStep, fallbackEmail) => {
        setOtpToken(data.otpToken);
        setMaskedEmail(data.maskedEmail || fallbackEmail);
        setDeliveryMethod(data.deliveryMethod || 'email');
        setDevOtp(data.devOtp || '');
        setOtpDigits(['', '', '', '', '', '']);
        setExpiresIn(data.expiresInSeconds || 300);
        setResendCooldown(30);
        setStatusMessage(data.message || 'Verification OTP sent.');
        setStep(nextStep);
    };

    const handleCredentialsSubmit = async (e) => {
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

            if (res.data?.requiresEmailVerification) {
                applyOtpSessionResponse(res.data, 'verify-email', cleanEmail);
            } else if (res.data?.requiresOtp) {
                applyOtpSessionResponse(res.data, 'otp', cleanEmail);
            } else if (res.data?.token) {
                localStorage.setItem('token', res.data.token);
                localStorage.setItem('user', JSON.stringify(res.data.user));
                navigate('/dashboard');
            }
        } catch (err) {
            setError(err.response?.data?.message || err.response?.data?.error || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyLoginOtp = async (e) => {
        e.preventDefault();
        setError('');
        const otp = otpDigits.join('');
        if (otp.length !== 6) {
            setError('Please enter all 6 digits of your OTP.');
            return;
        }

        setLoading(true);
        try {
            const res = await axios.post(apiUrl('/api/auth/verify-otp'), { otpToken, otp });
            localStorage.setItem('token', res.data.token);
            localStorage.setItem('user', JSON.stringify(res.data.user));
            navigate('/dashboard');
        } catch (err) {
            setError(err.response?.data?.message || err.response?.data?.error || 'OTP verification failed.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyEmailFromLogin = async (e) => {
        e.preventDefault();
        setError('');
        const otp = otpDigits.join('');
        if (otp.length !== 6) {
            setError('Please enter all 6 digits of your verification code.');
            return;
        }

        setLoading(true);
        try {
            await axios.post(apiUrl('/api/auth/verify-email'), { otpToken, otp });
            // Now proceed directly to login OTP automatically
            const loginRes = await axios.post(apiUrl('/api/auth/login'), {
                email: formData.email.trim().toLowerCase(),
                password: formData.password
            });
            if (loginRes.data?.requiresOtp) {
                applyOtpSessionResponse(loginRes.data, 'otp', formData.email.trim().toLowerCase());
            } else {
                setStatusMessage('Email verified! Please log in.');
                setStep('credentials');
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Email verification failed.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendCurrentOtp = async () => {
        if (resendCooldown > 0 || resending) return;
        setError('');
        setStatusMessage('');
        setResending(true);
        try {
            if (step === 'forgot-reset') {
                const res = await axios.post(apiUrl('/api/auth/forgot-password'), {
                    email: forgotEmail.trim().toLowerCase()
                });
                applyOtpSessionResponse(res.data, 'forgot-reset', forgotEmail.trim().toLowerCase());
            } else {
                const endpoint = step === 'verify-email'
                    ? '/api/auth/resend-verify-email'
                    : '/api/auth/resend-otp';
                const res = await axios.post(apiUrl(endpoint), { otpToken });
                applyOtpSessionResponse(res.data, step, formData.email.trim().toLowerCase());
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to resend OTP. Please try again.');
        } finally {
            setResending(false);
        }
    };

    const handleRequestResetOtp = async (e) => {
        e.preventDefault();
        setError('');
        setStatusMessage('');
        const cleanEmail = forgotEmail.trim().toLowerCase();
        if (!cleanEmail) {
            setError('Please enter your registered email.');
            return;
        }
        setLoading(true);
        try {
            const res = await axios.post(apiUrl('/api/auth/forgot-password'), { email: cleanEmail });
            setNewPassword('');
            setConfirmPassword('');
            applyOtpSessionResponse(res.data, 'forgot-reset', cleanEmail);
        } catch (err) {
            setError(err.response?.data?.message || 'Could not send password reset OTP.');
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        setError('');
        const otp = otpDigits.join('');
        if (otp.length !== 6) {
            setError('Please enter all 6 digits of your reset OTP.');
            return;
        }
        if (newPassword.length < 6) {
            setError('New password must be at least 6 characters.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);
        try {
            const res = await axios.post(apiUrl('/api/auth/reset-password'), {
                otpToken,
                otp,
                newPassword
            });
            setFormData({ email: forgotEmail.trim().toLowerCase(), password: '' });
            setStatusMessage(res.data?.message || 'Password reset successfully! Please log in.');
            setStep('credentials');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to reset password.');
        } finally {
            setLoading(false);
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
                    Protected with 2-step email OTP verification &amp; rate limiting.
                </div>
            </div>

            <div className="auth-form-side" style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '1.25rem', right: '1.25rem', zIndex: 5 }}>
                    <ThemeToggleButton />
                </div>

                <div className="auth-card">
                    {step === 'credentials' && (
                        <>
                            <h2 className="auth-card-title">Log in</h2>
                            <p className="auth-card-sub">Enter your details to receive a 6-digit verification OTP.</p>

                            {error && <div className="auth-error">{error}</div>}
                            {statusMessage && !error && (
                                <div className="otp-status-banner">{statusMessage}</div>
                            )}

                            <form onSubmit={handleCredentialsSubmit}>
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
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label className="auth-label" htmlFor="password" style={{ marginBottom: 0 }}>Password</label>
                                        <button
                                            type="button"
                                            className="otp-resend-btn"
                                            onClick={() => {
                                                setForgotEmail(formData.email);
                                                setError('');
                                                setStatusMessage('');
                                                setStep('forgot-email');
                                            }}
                                        >
                                            Forgot Password?
                                        </button>
                                    </div>
                                    <input
                                        id="password"
                                        className="auth-input"
                                        type="password"
                                        name="password"
                                        placeholder="••••••••"
                                        value={formData.password}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>

                                <button className="auth-submit" type="submit" disabled={loading}>
                                    {loading ? 'Sending OTP…' : 'Continue & Send OTP'}
                                </button>
                            </form>

                            <p className="auth-switch">
                                Don't have an account? <Link to="/signup">Create one</Link>
                            </p>
                        </>
                    )}

                    {(step === 'otp' || step === 'verify-email') && (
                        <>
                            <div className="otp-header-badge">
                                <ShieldCheck size={16} />
                                <span>{step === 'verify-email' ? 'Email Activation Required' : '2-Step OTP Verification'}</span>
                            </div>
                            <h2 className="auth-card-title">
                                {step === 'verify-email' ? 'Verify Your Email' : 'Verify OTP'}
                            </h2>
                            <p className="auth-card-sub" style={{ marginBottom: '1.25rem' }}>
                                <Mail size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '5px' }} />
                                Enter the 6-digit code sent to <strong>{maskedEmail}</strong>
                            </p>

                            {error && <div className="auth-error">{error}</div>}
                            {statusMessage && !error && (
                                <div className="otp-status-banner">{statusMessage}</div>
                            )}

                            <form onSubmit={step === 'verify-email' ? handleVerifyEmailFromLogin : handleVerifyLoginOtp}>
                                <OtpInput
                                    digits={otpDigits}
                                    onChangeDigits={setOtpDigits}
                                    expiresIn={expiresIn}
                                    resendCooldown={resendCooldown}
                                    onResend={handleResendCurrentOtp}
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
                                    {loading
                                        ? 'Verifying…'
                                        : step === 'verify-email'
                                            ? 'Verify Email & Continue'
                                            : 'Verify & Log in'}
                                </button>
                            </form>

                            <button
                                type="button"
                                className="otp-back-btn"
                                onClick={() => {
                                    setStep('credentials');
                                    setError('');
                                    setStatusMessage('');
                                }}
                                disabled={loading}
                            >
                                <ArrowLeft size={14} /> Back to Email &amp; Password
                            </button>
                        </>
                    )}

                    {step === 'forgot-email' && (
                        <>
                            <div className="otp-header-badge">
                                <KeyRound size={16} />
                                <span>Password Recovery</span>
                            </div>
                            <h2 className="auth-card-title">Forgot Password</h2>
                            <p className="auth-card-sub">
                                Enter your registered email address to receive a 6-digit reset OTP.
                            </p>

                            {error && <div className="auth-error">{error}</div>}

                            <form onSubmit={handleRequestResetOtp}>
                                <div className="auth-field">
                                    <label className="auth-label" htmlFor="forgotEmail">Registered Email</label>
                                    <input
                                        id="forgotEmail"
                                        className="auth-input"
                                        type="email"
                                        placeholder="you@example.com"
                                        value={forgotEmail}
                                        onChange={(e) => setForgotEmail(e.target.value)}
                                        required
                                    />
                                </div>

                                <button className="auth-submit" type="submit" disabled={loading}>
                                    {loading ? 'Sending Reset OTP…' : 'Send Reset OTP'}
                                </button>
                            </form>

                            <button
                                type="button"
                                className="otp-back-btn"
                                onClick={() => {
                                    setStep('credentials');
                                    setError('');
                                }}
                                disabled={loading}
                            >
                                <ArrowLeft size={14} /> Back to Log in
                            </button>
                        </>
                    )}

                    {step === 'forgot-reset' && (
                        <>
                            <div className="otp-header-badge">
                                <KeyRound size={16} />
                                <span>Reset Password via OTP</span>
                            </div>
                            <h2 className="auth-card-title">Set New Password</h2>
                            <p className="auth-card-sub" style={{ marginBottom: '1.25rem' }}>
                                <Mail size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '5px' }} />
                                Enter the 6-digit OTP sent to <strong>{maskedEmail}</strong>
                            </p>

                            {error && <div className="auth-error">{error}</div>}
                            {statusMessage && !error && (
                                <div className="otp-status-banner">{statusMessage}</div>
                            )}

                            <form onSubmit={handleResetPassword}>
                                <OtpInput
                                    digits={otpDigits}
                                    onChangeDigits={setOtpDigits}
                                    expiresIn={expiresIn}
                                    resendCooldown={resendCooldown}
                                    onResend={handleResendCurrentOtp}
                                    resending={resending}
                                    disabled={loading}
                                    deliveryMethod={deliveryMethod}
                                    devOtp={devOtp}
                                />

                                <div className="auth-field">
                                    <label className="auth-label" htmlFor="resetNewPassword">New Password</label>
                                    <input
                                        id="resetNewPassword"
                                        className="auth-input"
                                        type="password"
                                        placeholder="At least 6 characters"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        required
                                        minLength={6}
                                        disabled={loading}
                                    />
                                </div>

                                <div className="auth-field">
                                    <label className="auth-label" htmlFor="resetConfirmPassword">Confirm New Password</label>
                                    <input
                                        id="resetConfirmPassword"
                                        className="auth-input"
                                        type="password"
                                        placeholder="Re-enter new password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        required
                                        minLength={6}
                                        disabled={loading}
                                    />
                                </div>

                                <button
                                    className="auth-submit"
                                    type="submit"
                                    disabled={loading || otpDigits.join('').length !== 6 || expiresIn === 0}
                                >
                                    {loading ? 'Resetting Password…' : 'Verify OTP & Reset Password'}
                                </button>
                            </form>

                            <button
                                type="button"
                                className="otp-back-btn"
                                onClick={() => {
                                    setStep('credentials');
                                    setError('');
                                    setStatusMessage('');
                                }}
                                disabled={loading}
                            >
                                <ArrowLeft size={14} /> Back to Log in
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default Login;
