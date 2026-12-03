import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, LifeBuoy, Mail, MessageSquare, Send, CheckCircle2, Headphones, Clock } from 'lucide-react';
import './Dashboard.css';

function ContactSupport() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user')) || {};
  
  const [formData, setFormData] = useState({
    name: user.name || '',
    email: user.email || '',
    category: 'Technical Support',
    subject: '',
    message: ''
  });

  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.subject || !formData.message) return;
    setSubmitted(true);
  };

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
            <LifeBuoy size={24} color="#6366f1" />
            <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '800' }}>Contact Support</h2>
          </div>
        </div>
      </header>

      <main className="dash-main" style={{ maxWidth: '900px', margin: '2rem auto' }}>
        <div className="glass-panel" style={{ padding: '2.5rem', borderRadius: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem' }}>
            <Headphones size={32} color="#a855f7" />
            <div>
              <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: '800' }}>How Can We Help You?</h1>
              <p style={{ margin: '0.25rem 0 0 0', color: 'var(--text-sub)', fontSize: '0.9rem' }}>
                Our dedicated support team is here to assist with any questions or technical assistance.
              </p>
            </div>
          </div>

          {/* Quick Info Badges */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
            <div style={{ padding: '1rem 1.25rem', borderRadius: '12px', background: 'rgba(99, 102, 241, 0.1)', border: '1px solid rgba(99, 102, 241, 0.2)', display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <Mail size={24} color="#6366f1" />
              <div>
                <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>Email Support</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>support@mockinterview.ai</div>
              </div>
            </div>

            <div style={{ padding: '1rem 1.25rem', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)', display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <Clock size={24} color="#10b981" />
              <div>
                <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>Average Response Time</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)' }}>Under 24 Hours</div>
              </div>
            </div>
          </div>

          {submitted ? (
            <div style={{ textAlign: 'center', padding: '3rem 1.5rem', background: 'rgba(16, 185, 129, 0.08)', borderRadius: '16px', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
              <CheckCircle2 size={56} color="#10b981" style={{ marginBottom: '1rem' }} />
              <h3 style={{ margin: 0, fontSize: '1.4rem', fontWeight: '800', color: '#10b981' }}>Message Received Successfully!</h3>
              <p style={{ margin: '0.5rem 0 1.5rem 0', color: 'var(--text-main)', fontSize: '0.95rem' }}>
                Thank you for contacting us. A support representative will review your message and reply to <strong>{formData.email}</strong> shortly.
              </p>
              <button 
                onClick={() => setSubmitted(false)} 
                className="dash-btn-secondary"
                style={{ padding: '0.6rem 1.5rem', fontSize: '0.9rem' }}
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: '600', marginBottom: '0.4rem', fontSize: '0.9rem' }}>Your Name</label>
                  <input 
                    type="text" 
                    required 
                    value={formData.name} 
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter your name"
                    style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(255,255,255,0.15)', color: 'white', outline: 'none' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: '600', marginBottom: '0.4rem', fontSize: '0.9rem' }}>Email Address</label>
                  <input 
                    type="email" 
                    required 
                    value={formData.email} 
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="Enter your email"
                    style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(255,255,255,0.15)', color: 'white', outline: 'none' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: '600', marginBottom: '0.4rem', fontSize: '0.9rem' }}>Category</label>
                <select 
                  value={formData.category} 
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.9)', border: '1px solid rgba(255,255,255,0.15)', color: 'white', outline: 'none' }}
                >
                  <option value="Technical Support">Technical Support & Bugs</option>
                  <option value="Certificate Query">Certificate & Report Query</option>
                  <option value="Account Issue">Account & Login Support</option>
                  <option value="Feature Request">Feature Request & Suggestions</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: '600', marginBottom: '0.4rem', fontSize: '0.9rem' }}>Subject</label>
                <input 
                  type="text" 
                  required 
                  value={formData.subject} 
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="Brief summary of your question or issue"
                  style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(255,255,255,0.15)', color: 'white', outline: 'none' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: '600', marginBottom: '0.4rem', fontSize: '0.9rem' }}>Message</label>
                <textarea 
                  required 
                  rows={5} 
                  value={formData.message} 
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Describe your issue or question in detail..."
                  style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(255,255,255,0.15)', color: 'white', outline: 'none', resize: 'vertical' }}
                />
              </div>

              <button 
                type="submit" 
                className="dash-btn-primary" 
                style={{ padding: '0.85rem 1.5rem', fontSize: '1rem', width: '100%', justifyContent: 'center', marginTop: '0.5rem' }}
              >
                <Send size={18} /> Submit Support Request
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

export default ContactSupport;
