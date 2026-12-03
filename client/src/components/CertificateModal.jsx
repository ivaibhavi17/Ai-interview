import { useRef } from 'react';
import { Award, Download, X, CheckCircle, ShieldCheck } from 'lucide-react';
import html2pdf from 'html2pdf.js';
import soundFx from '../utils/soundFx';
import './CertificateModal.css';

function CertificateModal({ candidateName, score, date, onClose }) {
  const certRef = useRef(null);
  const certId = `CERT-MOCKAI-${Math.floor(100000 + Math.random() * 900000)}`;
  const dateFormatted = new Date(date || Date.now()).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const handleDownloadCert = () => {
    if (!certRef.current) return;
    const element = certRef.current;
    
    const opt = {
      margin:       0.2,
      filename:     `Verified_Certificate_${candidateName.replace(/\s+/g, '_')}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'landscape' }
    };

    html2pdf().set(opt).from(element).save();
  };

  return (
    <div className="cert-modal-backdrop" onClick={onClose}>
      <div className="cert-modal-card glass-panel" onClick={(e) => e.stopPropagation()}>
        <button className="cert-close-btn" onClick={onClose}>
          <X size={20} />
        </button>

        <div className="cert-paper" ref={certRef}>
          <div className="cert-border-inner">
            <div className="cert-header-icon">
              <Award size={48} color="#f59e0b" />
            </div>
            
            <div className="cert-title-primary">Certificate of Completion</div>
            <div className="cert-subtitle">PROUDLY PRESENTED TO</div>

            <div className="cert-candidate-name">{candidateName || 'Candidate Name'}</div>

            <div className="cert-body-text">
              For successfully completing the AI Mock Technical Interview with an overall accuracy rating of
            </div>

            <div className="cert-score-badge">
              {score}% Overall Performance
            </div>

            <div className="cert-footer-grid">
              <div className="cert-footer-col">
                <div className="cert-date">{dateFormatted}</div>
                <div className="cert-lbl">Date Issued</div>
              </div>

              <div className="cert-seal">
                <ShieldCheck size={36} color="#10b981" />
                <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: '700' }}>VERIFIED ASSISTANT</span>
              </div>

              <div className="cert-footer-col">
                <div className="cert-id">{certId}</div>
                <div className="cert-lbl">Certificate ID</div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <button onClick={handleDownloadCert} className="dash-btn-primary" style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Download size={16} /> Download Official PDF Certificate
          </button>
          
          <button 
            onClick={() => {
              const text = `🎉 Excited to share that I just completed an AI Mock Technical Interview on Mock Interview AI with an overall score of ${score}%! 🚀 #MockInterview #AI #CareerGrowth`;
              window.open(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`, '_blank');
            }} 
            className="dash-btn-primary" 
            style={{ background: 'linear-gradient(135deg, #0077b5, #005582)', border: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}
          >
            <span>Share on LinkedIn</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default CertificateModal;
