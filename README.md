# 🚀 Mock Interview AI - Enterprise AI Candidate Assessment & Practice Ecosystem

> **An AI-powered, full-stack mock interview & candidate evaluation platform equipped with real-time video speech analysis, Groq Llama-3 question synthesis, ML market-fit predictions, ATS 2.0 resume parsing, target company tracks, and a glassmorphic Admin Control Suite.**

---

## 🌟 Key Platform Features

### 🤖 1. AI Interview & Voice Examiner
- **Real-Time Video & Speech Evaluation**: Webcam integration with face emotion tracking and automated transcription.
- **AI Voice SpeechSynthesis**: AI Examiner speaks questions aloud with voice mute/replay controls.
- **Live Code Playground**: Embedded code editor supporting JavaScript, Python, C++, and Java for technical coding questions.

### 📊 2. ML Hiring & Salary Prediction Engine
- **Predictive Analytics (`mlPredictor.js`)**: Calculates candidate **Hiring Probability Match %** (e.g. *88% Match for Top Product Tech Companies*).
- **Market Salary Bracket**: Estimates market salary range (e.g. *₹14 - ₹22 LPA / $90k - $130k/yr*).
- **Candidate Readiness Classification**: Categorizes candidates into tiers (*Top 5% Elite*, *Strong Hire*, *Qualified*).

### 🏢 3. Target Company Practice Tracks
- **Google FAANG Track**: Deep Algorithms & System Design focus.
- **Amazon Leadership Track**: Focused on 14 Leadership Principles & STAR method responses.
- **Microsoft Architecture Track**: Focus on System Design, Clean Code, & Scalability.
- **Fast Startup Track**: Focus on Rapid Prototyping & Full Stack agility.

### 🌐 4. Shareable Recruiter Public Profile (`/p/:userId`)
- **Verified Public Candidate Landing Page**: Standalone shareable link for HRs and recruiters showcasing verified candidate scores, ATS ratings, session history, and achievement badges.
- **1-Click Recruiter Link Generator**: One-click copy link from candidate dashboard.

### 📄 5. ATS 2.0 Resume Matcher & Performance Reports
- **ATS Resume Scoring (0-100)**: Analyzes uploaded PDFs for technical keyword presence, structural bonus points, missing keywords, and recommended roles.
- **PDF Executive Reports**: Downloadable executive performance reports.
- **Verified PDF Certificate**: High performers (score ≥ 70%) can claim an official **Certificate of Completion** with 1-click **LinkedIn Sharing**.

### 🛡️ 6. Glassmorphism Admin Control Suite (`/admin`)
- **System Metrics**: Total Users, Total Interviews, Total Resumes, and Platform Average Score.
- **User Management**: Role toggling (`User` ↔ `Admin`), search, filter, and safe deletion.
- **Question Bank Manager**: Create, view, and delete custom admin questions by category & difficulty.
- **Global Announcement Banner**: Live platform-wide notice board publisher.
- **1-Click CSV Exports**: Download Users List CSV & Interview Reports CSV.

---

## 🛠️ Technology Stack

- **Frontend**: React 19, Vite, React Router DOM v7, Lucide React Icons, Axios, HTML2Canvas, HTML2PDF.js
- **Backend**: Node.js, Express.js, MongoDB (Mongoose), JWT Authentication, Multer, PDF-Parse
- **AI / ML Integration**: Groq Llama-3 API, Web SpeechSynthesis API, Face-api.js, Custom ML Predictor Engine
- **Styling**: Vanilla CSS3, Modern Dark Glassmorphism Design System, Responsive Media Queries

---

## 🚀 Quickstart Installation Guide

### Prerequisites
- Node.js (v18+)
- MongoDB running locally or MongoDB Atlas Connection String
- Groq API Key (get a free key at [console.groq.com](https://console.groq.com))

### 1. Backend Setup
```bash
cd server
npm install
```

Create a `.env` file inside the `server/` directory:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/mock-interview-db
JWT_SECRET=super_secret_jwt_key_12345
GROQ_API_KEY=your_groq_api_key_here
```

Start the backend server:
```bash
npm start
```

### 2. Frontend Setup
```bash
cd client
npm install
npm run dev
```

### ⚡ 3. Docker 1-Click Launch Option (Recommended)
If you have **Docker Desktop** installed, launch the entire stack (MongoDB + Express Backend + React Client) with a single command:

```bash
docker-compose up --build
```

The application will be live at `http://localhost:5173`.

---

## 🔐 API Endpoint Documentation

| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/auth/register` | Register a new user | Public |
| `POST` | `/api/auth/login` | Authenticate user & receive JWT token | Public |
| `POST` | `/api/resume/upload` | Upload & parse resume PDF with ATS 2.0 analysis | Private |
| `POST` | `/api/ai/generate-questions` | Generate AI interview questions using Groq Llama-3 | Private |
| `GET` | `/api/interview/:id` | Fetch detailed report with ML predictions & video link | Private |
| `GET` | `/api/interview/public-profile/:userId` | Fetch candidate recruiter profile | Public |
| `GET` | `/api/admin/stats` | Fetch overall platform metrics | Admin Only |
| `PUT` | `/api/admin/users/:id/role` | Toggle user role (`user` ↔ `admin`) | Admin Only |
| `GET` | `/api/admin/export/users` | Download Users List CSV | Admin Only |
| `GET` | `/api/admin/export/interviews` | Download Interview Records CSV | Admin Only |

---

## 📜 License & Acknowledgments

Built for tech candidates, job seekers, and recruiters worldwide. Powered by **Antigravity AI**.
