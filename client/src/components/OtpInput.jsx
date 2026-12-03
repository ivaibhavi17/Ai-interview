import { useEffect, useRef } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';

/**
 * Reusable 6-digit OTP input grid with paste support, keyboard navigation,
 * expiry timer, resend cooldown, and Dev OTP preview banner.
 */
function OtpInput({
    digits,
    onChangeDigits,
    expiresIn,
    resendCooldown,
    onResend,
    resending = false,
    disabled = false,
    deliveryMethod = 'email',
    devOtp = '',
    autoFocus = true
}) {
    const inputRefs = useRef([]);

    useEffect(() => {
        if (autoFocus) {
            const id = setTimeout(() => {
                inputRefs.current[0]?.focus();
            }, 50);
            return () => clearTimeout(id);
        }
        return undefined;
    }, [autoFocus]);

    const handleDigitChange = (index, rawValue) => {
        const digit = rawValue.replace(/\D/g, '').slice(-1);
        const updated = [...digits];
        updated[index] = digit;
        onChangeDigits(updated);
        if (digit && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !digits[index] && index > 0) {
            const updated = [...digits];
            updated[index - 1] = '';
            onChangeDigits(updated);
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowLeft' && index > 0) {
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handlePaste = (e) => {
        const pasted = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        e.preventDefault();
        const next = ['', '', '', '', '', ''];
        for (let i = 0; i < pasted.length; i += 1) {
            next[i] = pasted[i];
        }
        onChangeDigits(next);
        inputRefs.current[Math.min(pasted.length, 5)]?.focus();
    };

    const formatSeconds = (sec) => {
        const mins = Math.floor(sec / 60);
        const rem = sec % 60;
        return `${mins}:${String(rem).padStart(2, '0')}`;
    };

    return (
        <>
            {deliveryMethod === 'dev' && devOtp && (
                <div className="otp-dev-banner">
                    <div className="otp-dev-text">
                        <Sparkles size={15} />
                        <span>Dev OTP (SMTP not set): <strong>{devOtp}</strong></span>
                    </div>
                    <button
                        type="button"
                        className="otp-dev-fill-btn"
                        onClick={() => onChangeDigits(devOtp.split(''))}
                        disabled={disabled}
                    >
                        Fill OTP
                    </button>
                </div>
            )}

            <div className="otp-digits-row" onPaste={handlePaste}>
                {digits.map((digit, idx) => (
                    <input
                        key={idx}
                        ref={(el) => { inputRefs.current[idx] = el; }}
                        type="text"
                        inputMode="numeric"
                        autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(idx, e)}
                        className="otp-digit-box"
                        aria-label={`OTP digit ${idx + 1}`}
                        disabled={disabled}
                    />
                ))}
            </div>

            <div className="otp-meta-row">
                <span className={`otp-expiry ${expiresIn === 0 ? 'expired' : ''}`}>
                    {expiresIn > 0 ? `Expires in ${formatSeconds(expiresIn)}` : 'OTP expired'}
                </span>
                {onResend && (
                    <button
                        type="button"
                        className="otp-resend-btn"
                        onClick={onResend}
                        disabled={resendCooldown > 0 || resending || disabled}
                    >
                        <RefreshCw size={13} className={resending ? 'spin-icon' : ''} />
                        {resending
                            ? 'Sending...'
                            : resendCooldown > 0
                                ? `Resend in ${resendCooldown}s`
                                : 'Resend OTP'}
                    </button>
                )}
            </div>
        </>
    );
}

export default OtpInput;
