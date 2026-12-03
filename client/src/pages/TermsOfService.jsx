import { useNavigate } from 'react-router-dom';
import { ArrowLeft, FileCheck, Scale, Award, CheckCircle } from 'lucide-react';
import './Dashboard.css';

function TermsOfService() {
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
            <FileCheck size={24} color="#6366f1" />
            <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '800' }}>Terms of Service</h2>
          </div>
        </div>
      </header>

      <main className="dash-main" style={{ maxWidth: '900px', margin: '2rem auto' }}>
        <div className="glass-panel" style={{ padding: '2.5rem', borderRadius: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem' }}>
            <Scale size={32} color="#38bdf8" />
            <div>
              <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: '800' }}>Terms & Usage Conditions</h1>
              <p style={{ margin: '0.25rem 0 0 0', color: 'var(--text-sub)', fontSize: '0.9rem' }}>
                Please review the terms of service governing your use of Mock Interview AI
              </p>
            </div>
          </div>

          <div style={{ lineHeight: '1.7', color: 'var(--text-main)', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <section>
              <h3 style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0' }}>
                <CheckCircle size={20} /> 1. Platform Purpose & Usage
              </h3>
              <p>
                Mock Interview AI provides AI-driven interview practice, resume analysis, facial emotion evaluation, and coding assessment tools. The platform is designed for educational, skill development, and interview preparation purposes for candidates.
              </p>
            </section>

            <section>
              <h3 style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0' }}>
                <CheckCircle size={20} /> 2. Account Security & Responsibilities
              </h3>
              <p>
                Users are responsible for maintaining the confidentiality of their account credentials. You agree to use the platform in compliance with applicable laws and not to attempt unauthorized access to API endpoints, server systems, or other candidate accounts.
              </p>
            </section>

            <section>
              <h3 style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0' }}>
                <Award size={20} /> 3. Certificates & Performance Reports
              </h3>
              <p>
                Certificates generated upon interview completion represent your practice performance score on the Mock Interview AI platform. They serve as verified credentials of your technical practice and preparation diligence.
              </p>
            </section>

            <section>
              <h3 style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0' }}>
                <CheckCircle size={20} /> 4. Service Availability & Modifications
              </h3>
              <p>
                We continuously improve AI model capabilities and platform features. We reserve the right to update or enhance features, scoring algorithms, and interface elements to deliver the best interview preparation experience.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

export default TermsOfService;
