import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Shield, Lock, Eye, FileText } from 'lucide-react';
import './Dashboard.css';

function PrivacyPolicy() {
  const navigate = useNavigate();

  return (
    <div className="dash-shell">
      <header className="dash-header glass-header" style={{ padding: '1.25rem 2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button 
            onClick={() => navigate('/dashboard')} 
            className="dash-logout-btn"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <ArrowLeft size={18} /> Back to Dashboard
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield size={24} color="#6366f1" />
            <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '800' }}>Privacy Policy</h2>
          </div>
        </div>
      </header>

      <main className="dash-main" style={{ maxWidth: '900px', margin: '2rem auto' }}>
        <div className="glass-panel" style={{ padding: '2.5rem', borderRadius: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem' }}>
            <Lock size={32} color="#10b981" />
            <div>
              <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: '800' }}>Your Privacy & Data Protection</h1>
              <p style={{ margin: '0.25rem 0 0 0', color: 'var(--text-sub)', fontSize: '0.9rem' }}>
                Last Updated: July 2026 | Effective Date: Immediately
              </p>
            </div>
          </div>

          <div style={{ lineHeight: '1.7', color: 'var(--text-main)', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <section>
              <h3 style={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0' }}>
                <FileText size={20} /> 1. Resume Data & Upload Processing
              </h3>
              <p>
                When you upload your PDF resume to Mock Interview AI, your file is processed solely to extract technical skills, work experience, and educational background. This extracted information is passed securely to our AI system to generate relevant interview questions tailored to your profile. Your original PDF is stored securely in encrypted storage and is never shared with third parties.
              </p>
            </section>

            <section>
              <h3 style={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0' }}>
                <Eye size={20} /> 2. Audio & Video Recording Privacy
              </h3>
              <p>
                During your AI mock interview practice sessions, webcam video and audio streams are processed locally in your web browser for real-time facial expression tracking and speech-to-text transcription. Recorded video snippets are saved securely for your personal report review and certificate generation. You can delete your interview session recordings anytime directly from your Profile history page.
              </p>
            </section>

            <section>
              <h3 style={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0' }}>
                <Lock size={20} /> 3. AI Model Security & Confidentiality
              </h3>
              <p>
                Our system uses enterprise-grade API endpoints for evaluation and feedback generation. Candidate response data, speech transcripts, and coding snippets are processed transiently and are not used to train public AI models.
              </p>
            </section>

            <section>
              <h3 style={{ color: '#6366f1', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0' }}>
                <Shield size={20} /> 4. Your Rights & Control
              </h3>
              <p>
                You retain full ownership and control over your account data. You can view, export, or permanently delete your interview history, uploaded resumes, generated performance reports, and certificates at any time through your Profile settings.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

export default PrivacyPolicy;
