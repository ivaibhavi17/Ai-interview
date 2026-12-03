import { Sparkles, Subtitles } from 'lucide-react';
import AudioWaveform from './AudioWaveform';
import maleInterviewerImg from '../assets/ai-interviewer.jpg';
import femaleInterviewerImg from '../assets/ai-interviewer-female.jpg';
import './AIHumanInterviewer.css';

const PERSONAS = {
    male: {
        name: 'Aarav Sharma',
        role: 'AI Senior Interviewer',
        img: maleInterviewerImg
    },
    female: {
        name: 'Ananya Verma',
        role: 'AI Principal Interviewer',
        img: femaleInterviewerImg
    }
};

/**
 * Interactive video-call style AI Human Interviewer tile with persona switcher,
 * idle breathing, speaking aura/wave, and live subtitle captions.
 */
function AIHumanInterviewer({
    isAISpeaking,
    isRecording,
    isEvaluating,
    hasFeedback,
    persona = 'male',
    onChangePersona,
    subtitleText = ''
}) {
    const activePersona = PERSONAS[persona] || PERSONAS.male;

    let statusText = 'Ready';
    let statusTone = 'idle';

    if (isEvaluating) {
        statusText = 'Evaluating Answer...';
        statusTone = 'evaluating';
    } else if (isAISpeaking) {
        statusText = 'Speaking...';
        statusTone = 'speaking';
    } else if (isRecording) {
        statusText = 'Listening...';
        statusTone = 'listening';
    } else if (hasFeedback) {
        statusText = 'Sharing Feedback';
        statusTone = 'speaking';
    }

    const waveColor = isAISpeaking ? '#10b981' : isRecording ? '#38bdf8' : '#a855f7';

    return (
        <div className={`ai-human-tile status-${statusTone}`}>
            <div className="ai-human-stage">
                <img
                    src={activePersona.img}
                    alt={activePersona.name}
                    className={`ai-human-portrait ${isAISpeaking ? 'is-speaking' : ''}`}
                />
                <div className="ai-human-vignette" />
                {isAISpeaking && <div className="ai-human-speaking-aura" />}
            </div>

            <div className="ai-human-top-bar">
                <span className={`ai-live-chip status-${statusTone}`}>
                    <span className="ai-live-indicator" />
                    <Sparkles size={11} />
                    AI HUMAN
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {onChangePersona && (
                        <div className="ai-persona-switcher" role="group" aria-label="Switch AI Interviewer Persona">
                            <button
                                type="button"
                                className={`ai-persona-btn ${persona === 'male' ? 'active' : ''}`}
                                onClick={() => onChangePersona('male')}
                                title="Switch to Aarav (Male)"
                            >
                                Aarav
                            </button>
                            <button
                                type="button"
                                className={`ai-persona-btn ${persona === 'female' ? 'active' : ''}`}
                                onClick={() => onChangePersona('female')}
                                title="Switch to Ananya (Female)"
                            >
                                Ananya
                            </button>
                        </div>
                    )}
                    <span className={`ai-state-chip status-${statusTone}`}>
                        {statusText}
                    </span>
                </div>
            </div>

            {isAISpeaking && subtitleText && (
                <div className="ai-subtitle-bar">
                    <Subtitles size={13} style={{ flexShrink: 0, color: '#34d399' }} />
                    <span>{subtitleText}</span>
                </div>
            )}

            <div className="ai-human-bottom-bar">
                <div className="ai-human-identity">
                    <div className="ai-human-name">{activePersona.name}</div>
                    <div className="ai-human-role">{activePersona.role}</div>
                </div>
                <div className="ai-human-wave-wrap">
                    <AudioWaveform
                        active={isAISpeaking || isRecording || isEvaluating}
                        color={waveColor}
                        barCount={8}
                    />
                </div>
            </div>
        </div>
    );
}

export default AIHumanInterviewer;
