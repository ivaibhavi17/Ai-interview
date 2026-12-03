# 🤖 GD-Analyzer: Python AI Multimodal Engine

This directory contains the Python AI microservice that implements the heavy ML pipeline for the **AI-Based Group Discussion Evaluation System**.

---

## 🛠️ Modules Implemented

1. **OpenAI Whisper (`whisper`)**: Automatic Speech-to-Text transcription with word timestamps.
2. **Librosa (`librosa`)**: Speech pacing (WPM), awkward silences, vocal tremor, and pitch tracking.
3. **Sentence-Transformers (`all-MiniLM-L6-v2`)**: Semantic topic relevance cosine similarity calculation.
4. **VADER Sentiment (`vaderSentiment`)**: Tone classification (Confident, Cooperative, Aggressive, Passive).
5. **MediaPipe Vision (`mediapipe`)**: 3D Face Mesh eye-contact ratio and shoulder slope posture alignment.
6. **Placement Scoring Engine**: Weighted multi-criteria composite score (0-10) and corporate shortlist recommendation.

---

## 🚀 Setup & Installation

### 1. Create Python Virtual Environment (Python 3.10+ recommended)
```bash
cd ai_engine
python -m venv venv
# On Windows:
.\venv\Scripts\activate
# On Linux/Mac:
source venv/bin/activate
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Run Standalone Test Analyzer (CLI Mode)
```bash
python gd_analyzer.py
```

### 4. Launch FastAPI Microservice
```bash
python api_server.py
```
The AI API service will be live at `http://localhost:8000`. You can inspect the interactive Swagger API documentation at:
`http://localhost:8000/docs`

---

## 📡 API Endpoints

- `GET /health`: Model status and loaded AI backends.
- `POST /analyze-file`: Multipart upload of candidate GD video/audio (`.mp4` / `.wav`). Returns full JSON placement evaluation report.
- `POST /analyze-text`: Instant text and time evaluation turn.
