# 🎓 PROJECT DEFINITION & SYNOPSIS DOCUMENT

# AI-Based Group Discussion Evaluation System (GD-Analyzer)
### Intelligent Multimodal Assessment & Corporate Placement Shortlisting Platform

---

## 📌 1. Project Overview

| Attribute | Specification |
| :--- | :--- |
| **Project Title** | **AI-Based Group Discussion Evaluation System (GD-Analyzer)** |
| **Alternate Name** | Smart Group Discussion Assessment & Placement Shortlisting Platform using Multimodal AI |
| **Project Domain** | Artificial Intelligence, Computer Vision, Speech Processing, NLP, and IoT |
| **Target Stakeholders** | College Training & Placement Cell (T&P), Corporate HR Recruiters, Engineering Students |
| **Target Application** | Campus Placements GD Rounds, Soft-Skills Assessment, Corporate Recruitment Screening |

---

## 📝 2. Abstract

Group Discussions (GDs) are an essential preliminary elimination and evaluation filter in corporate campus placements and competitive examinations. However, traditional human-conducted GD evaluations are inherently subjective, prone to unconscious bias, inconsistent across batches, and unable to precisely monitor continuous non-verbal cues (posture, eye contact, micro-expressions) or exact speaking time allocation.

This project presents the **AI-Based Group Discussion Evaluation System (GD-Analyzer)**, an intelligent multimodal assessment platform that objectively and continuously monitors participants in a group discussion. The system tracks individual time utilization within allotted speaking slots (e.g., 2 minutes in a 10-minute 5-participant round), analyzes acoustic speech quality (pace in WPM, pauses, pitch variation, filler words), evaluates content semantic relevance to the discussion topic using transformers, maps sentiment and emotional tone, and tracks non-verbal engagement (eye contact, posture alignment, and facial composure). 

The platform produces individual performance diagnostic scorecards, an assigned GD behavioral role badge (*The Initiator*, *The Moderator*, *The Active Contributor*, *The Summarizer*), and generates an automated **Corporate Placement Shortlist Verdict** (*Shortlisted for HR Round*, *Borderline Review*, or *Needs Remediation*) with 1-click batch CSV exports for visiting company HRs.

---

## ❗ 3. Problem Statement

In conventional campus recruitment drives:
1. **Human Bias and Subjectivity**: Panelists often remember only the loudest, first, or last speaker (serial-position effect), while quiet but fact-backed contributors are overlooked.
2. **Scalability Bottlenecks**: A campus recruitment drive with 300+ students requires 30+ separate GD batches, leading to evaluator fatigue and declining assessment quality over time.
3. **Inability to Measure Micro-Metrics**: Human eyes cannot accurately measure exact speaking duration down to the second, words-per-minute (WPM) cadence, pause frequency, or gaze stability.
4. **Lack of Actionable Feedback**: Rejected candidates rarely receive concrete feedback explaining why they failed to clear the round.

**Proposed Solution**: A data-driven, transparent, and fair AI ecosystem combining Computer Vision, Audio Signal Processing, Natural Language Processing, and a dedicated Placement Officer Command Suite.

---

## 🎯 4. Objectives of the System

1. **Speaker Identification & Time Slot Tracking**: Detect when each participant speaks and compute exact percentage utilization of their allotted 2-minute slot.
2. **Acoustic Speech Quality Analysis**: Measure words-per-minute (WPM), speech pace stability, pause duration/awkward silences, and verbal filler frequencies (`um`, `uh`, `basically`, `like`).
3. **Semantic Content & Topic Relevance**: Quantify topic relevance and coherence between candidate arguments and the assigned GD topic statement using sentence embeddings.
4. **Sentiment & Communication Tone Classification**: Determine emotional maturity and tone (*Positive & Confident*, *Constructive & Cooperative*, *Aggressive / Combative*, *Passive / Hesitant*).
5. **Facial Expression & Composure Monitoring**: Track emotional stability (*Confident*, *Neutral*, *Nervous*) throughout the active and listening phases.
6. **Body Language & Gesture Detection**: Track gaze direction (eye contact ratio) and shoulder alignment (upright posture vs slouching) using MediaPipe.
7. **Placement Shortlisting Verdict**: Calculate an objective composite score (0 to 10) and assign placement shortlist recommendations for corporate recruiters.
8. **Batch Analytics for Placement Cell**: Furnish the TPO (Training & Placement Officer) with batch-wide leaderboards and 1-click CSV exports for visiting corporate companies.

---

## 🏛️ 5. System Architecture

```mermaid
flowchart TD
    subgraph Multi-Modal Input Layer
        A1[Wide-Angle HD Webcam / Laptop Camera]
        A2[Microphone Array / Clip-on Mics]
        A3[Hardware Pod: Desk Buttons & LED Status Rings]
    end

    subgraph Pre-Processing & Diarization
        B1[FFmpeg Audio/Video Demuxer]
        B2[Silero VAD / PyAnnote Speaker Diarization]
        B3[Frame Sampler & MediaPipe Face/Pose Pipeline]
    end

    subgraph Multimodal AI Engine
        C1[Whisper Speech-to-Text Engine]
        C2[Librosa Acoustic Engine: WPM, Pauses, Fillers]
        C3[Sentence-Transformers Topic Semantic Cosine Similarity]
        C4[VADER / BERT Tone & Sentiment Classifier]
        C5[MediaPipe Eye-Contact & Shoulder Posture Analyzer]
    end

    subgraph Analytics & Scoring Engine
        D1[Composite Weighted Scoring Model: 0 - 10 Scale]
        D2[GD Behavioral Role Badging Engine]
        D3[Corporate Placement Shortlist Verdict Classifier]
    end

    subgraph Output & Placement Suite
        E1[Live Real-Time Coaching HUD]
        E2[Individual Candidate PDF Report Card]
        E3[TPO Batch Command Portal & 1-Click Recruiter CSV Export]
    end

    A1 & A2 & A3 --> B1 & B2 & B3
    B1 & B2 & B3 --> C1 & C2 & C3 & C4 & C5
    C1 & C2 & C3 & C4 & C5 --> D1 & D2 & D3
    D1 & D2 & D3 --> E1 & E2 & E3
```

---

## 🧮 6. Mathematical Scoring Model & Formula

The candidate's final performance score is calculated on an objective scale of **0.0 to 10.0** using a multi-criteria weighted formula:

$$\text{Final Score} = (S_{\text{Time}} \times 0.20) + (S_{\text{Speech}} \times 0.20) + (S_{\text{Content}} \times 0.25) + (S_{\text{Sentiment}} \times 0.20) + (S_{\text{Gestures}} \times 0.15)$$

### Component Formulations:
1. **$S_{\text{Time}}$ (Time Slot Utilization - 20%)**:
   - Optimal speaking time: $75\% \le \frac{T_{\text{spoken}}}{T_{\text{allotted}}} \le 95\%$ ($S_{\text{Time}} = 9.0 - 10.0$).
   - Over-speaking penalty ($> 105\%$): Monopolizing the group floor reduces score.
   - Under-speaking penalty ($< 40\%$): High deduction for passivity.
2. **$S_{\text{Speech}}$ (Speech Fluency & Acoustic Pace - 20%)**:
   - Ideal cadence: $120 \le \text{WPM} \le 150$.
   - Deduction for excessive fillers ($> 3$ per turn) and awkward pauses ($> 3$s silence).
3. **$S_{\text{Content}}$ (Semantic Topic Relevance - 25%)**:
   - Cosine similarity between topic vector $\vec{v}_{\text{topic}}$ and speech embedding $\vec{v}_{\text{speech}}$:
     $$\text{Relevance} = \cos(\vec{v}_{\text{topic}}, \vec{v}_{\text{speech}}) = \frac{\vec{v}_{\text{topic}} \cdot \vec{v}_{\text{speech}}}{\|\vec{v}_{\text{topic}}\| \|\vec{v}_{\text{speech}}\|}$$
4. **$S_{\text{Sentiment}}$ (Communication Tone - 20%)**:
   - Assertive, respectful, and collaborative tone yields highest scores ($9.0$).
   - Aggressive/interruptive expressions lead to automatic deductions.
5. **$S_{\text{Gestures}}$ (Eye Contact & Posture - 15%)**:
   - Direct camera gaze $\ge 75\%$ time + horizontal shoulder alignment $\ge 80\%$ time.

---

## ⚙️ 7. Hardware & Software Requirements (With Justifications)

### A. Hardware Requirements
1. **Webcam / HD Camera (1080p, 30fps)**: Needed to capture clear face landmarks and posture geometry.
2. **Microphone Array / Clip-on USB Microphone**: Needed for accurate audio frequency analysis and acoustic clarity.
3. **Host Computer**: Intel i5 / AMD Ryzen 5 or higher, 16 GB RAM, NVIDIA GPU recommended for local inference or cloud backend.
4. **Smart GD Round-Table Pod (Hardware Prototype)**:
   - ESP32 Microcontroller board.
   - WS2812B RGB LED indicator rings for seat status (Green: Active, Amber: 30s Warning, Red: Time Over).
   - Pushbuttons for physical floor claiming on each candidate desk.

### B. Software Requirements
1. **Programming Language**: Python 3.10+ (AI Pipeline) & JavaScript/Node.js (Full Stack Web Architecture).
2. **Speech Recognition**: OpenAI Whisper (Local / Offline) + Web SpeechRecognition API.
3. **Acoustic Analysis**: Librosa, SoundFile, PyDub.
4. **NLP & Sentiment**: Sentence-Transformers (`all-MiniLM-L6-v2`), VADER Sentiment, Groq Llama-3 SDK.
5. **Computer Vision**: MediaPipe FaceMesh & Pose, OpenCV, `face-api.js`.
6. **Frontend**: React 19, Vite, Lucide Icons, Glassmorphism CSS3, `html2pdf.js`.
7. **Backend & Database**: Express.js, MongoDB (Mongoose), REST APIs.

---

## 🔬 8. Novelty & Original Academic Contribution

Standard emotion detectors merely categorize 7 basic emotions (happy, sad, fear, anger, surprise, neutral, disgust). 

**The original contribution of this project** is the synthesis of a novel **"Confidence & Professional Composure Index"**:
$$\text{Confidence Index} = f(\text{Facial Neutrality/Smile}, \text{Eye Gaze Stability}, \text{Head Stability}, \text{Shoulder Posture}, \text{Vocal Pitch Stability})$$

By correlating eye-contact stability and shoulder posture with vocal tremor and WPM pacing, the system translates raw computer vision landmarks into actionable human behavioral traits essential for corporate hiring.

---

## 🏢 9. College Placement Cell Specific Features

1. **Company-Specific GD Presets**:
   - *TCS NQT Track*: General awareness, structured clarity, ethics.
   - *Deloitte Consulting Track*: Analytical case studies, statistical citations.
   - *Mass Recruitment IT Drive*: Basic fluency, listening discipline.
   - *Product Tech / FAANG Track*: Technical depth, scalability, system trade-offs.
2. **Student Roll Number & Department Mapping**:
   - Automatic record linking with student roll number (e.g. `21CS042`), department (CSE, IT, ECE), and semester.
3. **Placement Verdict Categorization**:
   - 🟢 `SHORTLISTED_FOR_HR` (Score $\ge 7.5$)
   - 🟡 `BORDERLINE_REVIEW` (Score $5.5 - 7.4$)
   - 🔴 `NEEDS_REMEDIATION` (Score $< 5.5$)
4. **1-Click Recruiter CSV Export**:
   - Placement officers can instantly export comprehensive batch sheets with candidate scores and verdicts to share with visiting corporate recruiters.

---

## 📅 10. Conclusion & Expected Outcomes

The **AI-Based Group Discussion Evaluation System** modernizes and democratizes campus recruitment screening. By replacing human subjective judgment with reproducible, unbiased multimodal AI analytics, colleges can elevate their placement preparation quality, identify student communication gaps early, and present corporate recruiters with verified, data-backed candidate profiles.
