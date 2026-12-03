import { useState } from 'react';
import { 
  X, PlayCircle, FileText, Video, Award, ChevronRight, ChevronLeft, 
  Sparkles, CheckCircle2, Bot, Code, Cpu, Target, ArrowRight 
} from 'lucide-react';

export default function DemoModal({ isOpen, onClose, onStartInterview }) {
  const [activeStep, setActiveStep] = useState(0);

  if (!isOpen) return null;

  const steps = [
    {
      stepNumber: '01',
      title: 'Resume Upload & Interview Setup',
      subtitle: 'Personalized AI Questions tailored to your profile',
      icon: <FileText size={28} color="#38bdf8" />,
      badgeColor: '#38bdf8',
      description: 'Upload your PDF resume to let our AI scan your technical skills and work experience. Choose your target job role, company preset (FAANG, Startup, Banking, Tech), and question difficulty.',
      highlights: [
        'ATS Resume Score & Analysis',
        'Company & Role Presets',
        'Custom Job Description targeting'
      ],
      previewGraphic: (
        <div style={{
          background: 'rgba(15, 23, 42, 0.9)',
          borderRadius: '14px',
          padding: '1.25rem',
          border: '1px solid rgba(56, 189, 248, 0.3)',
          boxShadow: '0 10px 30px rgba(56, 189, 248, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          textAlign: 'left'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileText size={20} color="#38bdf8" />
            </div>
            <div>
              <div style={{ color: '#f8fafc', fontWeight: '700', fontSize: '0.95rem' }}>Resume_Senior_Dev.pdf</div>
              <div style={{ color: '#38bdf8', fontSize: '0.8rem', fontWeight: '600' }}>ATS Compatibility Score: 94/100</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
            <span style={{ background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8', padding: '3px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>React.js</span>
            <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', padding: '3px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>Node.js</span>
            <span style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', padding: '3px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>System Architecture</span>
          </div>
        </div>
      )
    },
    {
      stepNumber: '02',
      title: 'Live AI Voice & Video Interview',
      subtitle: 'Practice out loud with real-time feedback',
      icon: <Video size={28} color="#a855f7" />,
      badgeColor: '#a855f7',
      description: 'Interact with our AI Interviewer via webcam and microphone. The AI speaks questions out loud and analyzes your response for speech clarity, filler words, eye contact, and emotional confidence.',
      highlights: [
        'Real-time Speech Recognition',
        'Live Code Playground for Coding Questions',
        'Emotion & Facial Analysis'
      ],
      previewGraphic: (
        <div style={{
          background: 'rgba(15, 23, 42, 0.9)',
          borderRadius: '14px',
          padding: '1.25rem',
          border: '1px solid rgba(168, 85, 247, 0.3)',
          boxShadow: '0 10px 30px rgba(168, 85, 247, 0.15)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem'
        }}>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'linear-gradient(135deg, #a855f7, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.5rem', boxShadow: '0 0 15px rgba(168, 85, 247, 0.5)' }}>
              <Bot size={28} color="#fff" />
            </div>
            <div style={{ color: '#c084fc', fontSize: '0.8rem', fontWeight: '700' }}>AI Interviewer</div>
          </div>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.2)', border: '2px solid #10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.5rem' }}>
              <Video size={24} color="#10b981" />
            </div>
            <div style={{ color: '#34d399', fontSize: '0.8rem', fontWeight: '700' }}>Candidate Feed</div>
          </div>
        </div>
      )
    },
    {
      stepNumber: '03',
      title: 'Detailed AI Evaluation & Performance Score',
      subtitle: 'Comprehensive breakdown of strengths & improvement areas',
      icon: <CheckCircle2 size={28} color="#10b981" />,
      badgeColor: '#10b981',
      description: 'Receive an instant overall interview score (0-100%) along with granular feedback on technical correctness, words-per-minute (WPM), filler word count, and sample model answers.',
      highlights: [
        'Overall & Technical Score Gauges',
        'Speech Pace (WPM) & Filler Word Tracking',
        'Exportable PDF Evaluation Reports'
      ],
      previewGraphic: (
        <div style={{
          background: 'rgba(15, 23, 42, 0.9)',
          borderRadius: '14px',
          padding: '1.25rem',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          boxShadow: '0 10px 30px rgba(16, 185, 129, 0.15)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around'
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: '800', color: '#10b981' }}>92%</div>
            <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: '600' }}>Overall Score</div>
          </div>
          <div style={{ height: '35px', width: '1px', background: 'rgba(255,255,255,0.1)' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: '800', color: '#38bdf8' }}>135</div>
            <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: '600' }}>Words / Min</div>
          </div>
          <div style={{ height: '35px', width: '1px', background: 'rgba(255,255,255,0.1)' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: '800', color: '#f59e0b' }}>0</div>
            <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: '600' }}>Filler Words</div>
          </div>
        </div>
      )
    },
    {
      stepNumber: '04',
      title: 'Study Plan, Certificates & Recruiter Portfolio',
      subtitle: 'Showcase your interview readiness to recruiters',
      icon: <Award size={28} color="#f59e0b" />,
      badgeColor: '#f59e0b',
      description: 'Generate a 4-week AI Career Action Plan to fill knowledge gaps. Claim verified Interview Completion Certificates and copy your public Recruiter Portfolio link to attach to job applications!',
      highlights: [
        '4-Week AI Study Roadmap',
        'Printable Verification Certificates',
        'Public Recruiter Share Link'
      ],
      previewGraphic: (
        <div style={{
          background: 'rgba(15, 23, 42, 0.9)',
          borderRadius: '14px',
          padding: '1.25rem',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          boxShadow: '0 10px 30px rgba(245, 158, 11, 0.15)',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem'
        }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(245, 158, 11, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Award size={26} color="#f59e0b" />
          </div>
          <div style={{ textAlign: 'left', flex: 1 }}>
            <div style={{ color: '#fbbf24', fontWeight: '700', fontSize: '0.95rem' }}>Certificate of Excellence</div>
            <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Issued for Full Stack Engineering Mock Mastery</div>
          </div>
        </div>
      )
    }
  ];

  const currentStep = steps[activeStep];

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 1000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
      background: 'rgba(11, 15, 25, 0.75)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      animation: 'popIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '720px',
        background: 'rgba(26, 31, 46, 0.95)',
        border: '1px solid rgba(255, 255, 255, 0.15)',
        borderRadius: '24px',
        boxShadow: '0 25px 60px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255, 255, 255, 0.15)',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Top Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1.5rem 2rem',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'linear-gradient(90deg, rgba(56, 189, 248, 0.1), rgba(168, 85, 247, 0.1))'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #38bdf8, #a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 15px rgba(56, 189, 248, 0.4)' }}>
              <PlayCircle size={22} color="#ffffff" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700', color: '#f8fafc' }}>Website Demo & Guide</h2>
              <p style={{ margin: 0, fontSize: '0.85rem', color: '#94a3b8' }}>How to prepare, practice & master your AI Mock Interview</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#94a3b8',
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'rgba(239, 68, 68, 0.3)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Step Indicator Tabs */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '0.5rem',
          padding: '1rem 2rem',
          background: 'rgba(15, 23, 42, 0.5)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
        }}>
          {steps.map((s, idx) => {
            const isActive = idx === activeStep;
            return (
              <button
                key={idx}
                onClick={() => setActiveStep(idx)}
                style={{
                  background: isActive ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                  border: `1px solid ${isActive ? s.badgeColor : 'transparent'}`,
                  borderRadius: '12px',
                  padding: '0.6rem 0.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer',
                  transition: 'all 0.25s ease',
                  outline: 'none'
                }}
              >
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: '800',
                  color: isActive ? s.badgeColor : '#64748b',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  background: isActive ? `${s.badgeColor}33` : 'rgba(255,255,255,0.05)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {s.stepNumber}
                </span>
                <span style={{
                  fontSize: '0.8rem',
                  fontWeight: isActive ? '700' : '500',
                  color: isActive ? '#f8fafc' : '#94a3b8',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  Step {idx + 1}
                </span>
              </button>
            );
          })}
        </div>

        {/* Modal Body Content */}
        <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: `${currentStep.badgeColor}22`,
              border: `1px solid ${currentStep.badgeColor}66`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              {currentStep.icon}
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'inline-block', background: `${currentStep.badgeColor}25`, color: currentStep.badgeColor, padding: '2px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                Step {currentStep.stepNumber} of 04
              </div>
              <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.4rem', fontWeight: '700', color: '#f8fafc' }}>
                {currentStep.title}
              </h3>
              <p style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8', lineHeight: 1.5 }}>
                {currentStep.description}
              </p>
            </div>
          </div>

          {/* Graphic Preview Box */}
          <div>
            {currentStep.previewGraphic}
          </div>

          {/* Highlights Checklist */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '0.6rem',
            textAlign: 'left'
          }}>
            {currentStep.highlights.map((h, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#cbd5e1' }}>
                <CheckCircle2 size={16} color={currentStep.badgeColor} />
                <span>{h}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1.25rem 2rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(15, 23, 42, 0.7)'
        }}>
          <button
            onClick={() => setActiveStep(prev => Math.max(0, prev - 1))}
            disabled={activeStep === 0}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#f8fafc',
              padding: '0.6rem 1.25rem',
              borderRadius: '12px',
              fontSize: '0.88rem',
              fontWeight: '600',
              cursor: activeStep === 0 ? 'not-allowed' : 'pointer',
              opacity: activeStep === 0 ? 0.4 : 1,
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              transition: 'all 0.2s ease'
            }}
          >
            <ChevronLeft size={16} /> Previous Step
          </button>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            {activeStep < steps.length - 1 ? (
              <button
                onClick={() => setActiveStep(prev => Math.min(steps.length - 1, prev + 1))}
                style={{
                  background: 'linear-gradient(135deg, #6366f1, #a855f7)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '0.65rem 1.5rem',
                  borderRadius: '12px',
                  fontSize: '0.9rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 4px 15px rgba(99, 102, 241, 0.4)',
                  transition: 'all 0.2s ease'
                }}
              >
                Next Step <ChevronRight size={16} />
              </button>
            ) : (
              <button
                onClick={() => {
                  onClose();
                  if (onStartInterview) onStartInterview();
                }}
                style={{
                  background: 'linear-gradient(135deg, #38bdf8, #10b981)',
                  color: '#0f172a',
                  border: 'none',
                  padding: '0.65rem 1.5rem',
                  borderRadius: '12px',
                  fontSize: '0.9rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 4px 15px rgba(56, 189, 248, 0.4)',
                  transition: 'all 0.2s ease'
                }}
              >
                Start Practice Interview Now <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
