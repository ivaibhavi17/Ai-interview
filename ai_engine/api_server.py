"""
FastAPI Microservice for GD-Analyzer Python AI Engine
Run with: uvicorn api_server:app --host 0.0.0.0 --port 8000 --reload
"""

import os
import shutil
import tempfile
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from gd_analyzer import GDAnalyzer
from vision_proctor import YOLOProctorEngine

app = FastAPI(
    title="AI-Based Group Discussion Evaluation Engine",
    description="Multimodal Python AI service combining Whisper, Librosa, MediaPipe, and NLP for GD Assessment",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Analyzer & Vision Proctor Instances
analyzer = GDAnalyzer(whisper_model="base")
vision_proctor = YOLOProctorEngine()


class FrameAnalysisRequest(BaseModel):
    imageBase64: str

TEMP_DIR = (
    os.path.join(tempfile.gettempdir(), "temp_uploads")
    if os.environ.get("VERCEL")
    else os.path.join(os.path.dirname(__file__), "temp_uploads")
)
os.makedirs(TEMP_DIR, exist_ok=True)


class TextEvaluationRequest(BaseModel):
    topic: str
    transcript: str
    speaking_time_seconds: float = 100.0
    allotted_seconds: float = 120.0
    candidate_name: str = "Candidate"
    roll_no: str = "21CS042"
    department: str = "Computer Science"
    company_drive: str = "TCS NQT Campus Drive"


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "GD-Analyzer Python AI Microservice",
        "models": {
            "whisper": analyzer.whisper_model_name,
            "embeddings": analyzer.embedding_model_name,
            "vision": "MediaPipe Pose & FaceMesh"
        }
    }


@app.post("/analyze-file")
async def analyze_uploaded_file(
    topic: str = Form(...),
    allotted_seconds: int = Form(120),
    candidate_name: str = Form("Candidate"),
    roll_no: str = Form("21CS042"),
    department: str = Form("Computer Science"),
    company_drive: str = Form("TCS NQT Campus Drive"),
    file: UploadFile = File(...)
):
    """
    Upload an MP4 video or WAV/MP3 audio of a candidate's GD turn.
    Runs end-to-end multimodal AI analysis and returns placement verdict.
    """
    file_path = os.path.join(TEMP_DIR, file.filename)
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        candidate_meta = {
            "name": candidate_name,
            "roll_no": roll_no,
            "department": department,
            "company_drive": company_drive
        }

        report = analyzer.evaluate_candidate(
            topic=topic,
            video_or_audio_path=file_path,
            allotted_seconds=allotted_seconds,
            candidate_meta=candidate_meta
        )
        return report

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        # Cleanup uploaded file
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except Exception:
                pass


@app.post("/analyze-text")
def analyze_text_turn(payload: TextEvaluationRequest):
    """
    Quick evaluation of pre-transcribed text turn (e.g. from browser SpeechRecognition).
    """
    words = payload.transcript.split()
    wpm = int(len(words) / max(0.1, payload.speaking_time_seconds / 60.0))
    relevance = analyzer.analyze_topic_relevance(payload.topic, payload.transcript)
    sentiment_data = analyzer.analyze_sentiment(payload.transcript)

    scoring = analyzer.compute_composite_score(
        time_sec=payload.speaking_time_seconds,
        allotted_sec=payload.allotted_seconds,
        wpm=wpm,
        relevance=relevance,
        sentiment=sentiment_data["sentiment"],
        eye_contact=80.0
    )

    return {
        "status": "success",
        "topic": payload.topic,
        "transcript": payload.transcript,
        "metrics": {
            "wpm": wpm,
            "topic_relevance_percent": relevance,
            "sentiment": sentiment_data["sentiment"],
            "overall_score": scoring["overall_score"],
            "placement_verdict": scoring["placement_verdict"],
            "assigned_role": scoring["assigned_role"]
        }
    }


@app.post("/analyze-frame")
def analyze_webcam_frame(payload: FrameAnalysisRequest):
    """
    Analyze a single webcam frame using YOLOv8 (phone/person detection)
    and MediaPipe FaceMesh (eye contact / gaze estimation).
    """
    return vision_proctor.analyze_frame(payload.imageBase64)


@app.websocket("/ws/proctoring")
async def websocket_proctoring(websocket: WebSocket):
    """
    RTDS WebSocket stream for continuous frame-by-frame YOLOv8 + MediaPipe proctoring.
    """
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_json()
            image_b64 = data.get("imageBase64", "")
            result = vision_proctor.analyze_frame(image_b64)
            await websocket.send_json(result)
    except WebSocketDisconnect:
        pass


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("api_server:app", host="0.0.0.0", port=8000, reload=True)
