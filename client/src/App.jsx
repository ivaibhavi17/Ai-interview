import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Signup from './pages/Signup';
import Login from './pages/Login';
import ResumeUpload from './pages/ResumeUpload';
import Interview from './pages/Interview';

import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import Report from './pages/Report';
import Profile from './pages/Profile';
import Leaderboard from './pages/Leaderboard';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';
import ContactSupport from './pages/ContactSupport';
import PublicProfile from './pages/PublicProfile';
import GDSimulator from './pages/GDSimulator';
import GDReport from './pages/GDReport';
import LiveWebRTCInterview from './pages/LiveWebRTCInterview';

function App() {
  return (
    <ThemeProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Navigate to="/signup" />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/upload-resume" element={<ResumeUpload />} />
          <Route path="/interview" element={<Interview />} />
          <Route path="/live-interview" element={<LiveWebRTCInterview />} />
          <Route path="/gd" element={<Navigate to="/gd-arena" />} />
          <Route path="/gd-arena" element={<GDSimulator />} />
          <Route path="/gd-report" element={<GDReport />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/report/:id" element={<Report />} />
          <Route path="/p/:userId" element={<PublicProfile />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms-of-service" element={<TermsOfService />} />
          <Route path="/contact-support" element={<ContactSupport />} />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}

export default App;