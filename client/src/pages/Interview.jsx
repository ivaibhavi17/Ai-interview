import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Webcam from 'react-webcam';
import axios from 'axios';
import * as faceapi from 'face-api.js';
import { Send, Loader2, Timer, Code, Volume2, VolumeX, Play, SkipForward, Mic, PenLine, BookmarkPlus, ShieldAlert, ShieldCheck, MessageSquarePlus, Eye, Radio } from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import AIHumanInterviewer from '../components/AIHumanInterviewer';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { useVisionProctoring } from '../hooks/useVisionProctoring';
import { apiUrl, authHeaders } from '../config/api';
import './Interview.css';

function Interview() {
    const [questions, setQuestions] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [reviewQueue, setReviewQueue] = useState([]);
    const [isReviewPhase, setIsReviewPhase] = useState(false);
    const [reviewIndex, setReviewIndex] = useState(0);
    const [isRecording, setIsRecording] = useState(false);
    const [userAnswer, setUserAnswer] = useState('');
    const [isEvaluating, setIsEvaluating] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const [timeLeft, setTimeLeft] = useState(120);
    const [isAISpeaking, setIsAISpeaking] = useState(false);
    const [isVoiceMuted, setIsVoiceMuted] = useState(false);
    const [interviewerPersona, setInterviewerPersona] = useState(() => localStorage.getItem('interviewerPersona') || 'male');
    const [subtitleText, setSubtitleText] = useState('');
    const [activeFollowUp, setActiveFollowUp] = useState(null); // { question, parentIndex }

    // Proctoring State
    const [tabSwitches, setTabSwitches] = useState(0);
    const [faceMissingAlerts, setFaceMissingAlerts] = useState(0);
    const [proctoringWarning, setProctoringWarning] = useState('');
    const proctoringWarningsRef = useRef([]);
    const missingFaceStreakRef = useRef(0);
    const lastTabWarningRef = useRef(0);
    
    // Code Playground State
    const [showCodeEditor, setShowCodeEditor] = useState(false);
    const [codeSnippet, setCodeSnippet] = useState('// Write your code answer here\nfunction solution() {\n  return true;\n}');
    const [codeLanguage, setCodeLanguage] = useState('javascript');
    const [evaluatingCode, setEvaluatingCode] = useState(false);
    const [codeEvaluation, setCodeEvaluation] = useState(null);
    
    // Video Recording State
    const mediaRecorderRef = useRef(null);
    const recordedChunksRef = useRef([]);
    const fullMediaRecorderRef = useRef(null);
    const fullRecordedChunksRef = useRef([]);
    const recordingStartTimeRef = useRef(null);
    const [interviewResults, setInterviewResults] = useState([]);
    
    // Face Analysis state
    const [modelsLoaded, setModelsLoaded] = useState(false);
    const [currentEmotion, setCurrentEmotion] = useState('');
    
    const navigate = useNavigate();
    const recognitionRef = useRef(null);
    const webcamRef = useRef(null);

    const [cameraError, setCameraError] = useState(false);
    const [availableCameras, setAvailableCameras] = useState([]);
    const [selectedCameraId, setSelectedCameraId] = useState('');

    const handleVisionAlert = useCallback((warningMsg) => {
        proctoringWarningsRef.current.push(`${warningMsg} (${new Date().toLocaleTimeString()})`);
        setProctoringWarning(warningMsg);
        setTimeout(() => setProctoringWarning(''), 4500);
    }, []);

    const {
        visionEngine,
        eyeContactScore,
        phoneDetections,
        multiPersonAlerts,
        integrityScore: liveIntegrityScore,
        rtdsConnected
    } = useVisionProctoring({
        enabled: questions.length > 0 && !cameraError,
        webcamRef,
        tabSwitches,
        faceMissingAlerts,
        currentEmotion,
        onProctorAlert: handleVisionAlert
    });

    const loadCameraDevices = async () => {
        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoInputs = devices.filter(d => d.kind === 'videoinput');
            setAvailableCameras(videoInputs);

            if (videoInputs.length > 0) {
                const laptopCam = videoInputs.find(d => {
                    const label = (d.label || '').toLowerCase();
                    const isLaptopName = label.includes('integrated') || label.includes('internal') ||
                                         label.includes('built-in') || label.includes('front') ||
                                         label.includes('hd web') || label.includes('laptop') || label.includes('webcam');
                    const isPhoneOrVirtual = label.includes('phone') || label.includes('droid') ||
                                             label.includes('iriun') || label.includes('camo') ||
                                             label.includes('link to windows') || label.includes('virtual');
                    return isLaptopName && !isPhoneOrVirtual;
                });

                if (laptopCam) {
                    setSelectedCameraId(laptopCam.deviceId);
                } else if (!selectedCameraId) {
                    const nonPhone = videoInputs.find(d => {
                        const label = (d.label || '').toLowerCase();
                        return !label.includes('phone') && !label.includes('droid') &&
                               !label.includes('iriun') && !label.includes('camo') &&
                               !label.includes('link to windows');
                    });
                    setSelectedCameraId(nonPhone ? nonPhone.deviceId : videoInputs[0].deviceId);
                }
            }
        } catch (err) {
            console.warn('Could not enumerate cameras in interview:', err);
        }
    };

    useEffect(() => {
        const storedQuestions = localStorage.getItem('interviewQuestions');
        if (storedQuestions) {
            try {
                setQuestions(JSON.parse(storedQuestions));
            } catch (e) {
                console.error("Failed to parse questions", e);
            }
        }
        loadCameraDevices();

        return () => {
            if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.srcObject) {
                try {
                    webcamRef.current.video.srcObject.getTracks().forEach(track => track.stop());
                } catch (e) {}
            }
        };
    }, [navigate]);

    // Timer Countdown
    useEffect(() => {
        let timerId;
        if (questions.length > 0 && !isEvaluating && !feedback && timeLeft > 0) {
            timerId = setInterval(() => {
                setTimeLeft(prev => prev - 1);
            }, 1000);
        } else if (timeLeft === 0 && !isEvaluating && !feedback) {
            // Auto submit when time runs out
            handleSubmitResponse("Time ran out. No answer provided.");
        }
        return () => clearInterval(timerId);
    }, [timeLeft, isEvaluating, feedback, questions]);

    const startQuestionVideoRecorder = () => {
        if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.srcObject) {
            const stream = webcamRef.current.video.srcObject;
            
            // If current question recorder is active, stop it cleanly first
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                try { mediaRecorderRef.current.stop(); } catch(e) {}
            }

            recordedChunksRef.current = [];
            
            const getSupportedMimeType = () => {
                const candidateTypes = [
                    'video/webm;codecs=vp8,opus',
                    'video/webm;codecs=vp9,opus',
                    'video/webm',
                    'video/mp4'
                ];
                for (const type of candidateTypes) {
                    if (MediaRecorder.isTypeSupported(type)) return type;
                }
                return '';
            };

            const mimeType = getSupportedMimeType();
            const options = mimeType ? { mimeType } : {};

            try {
                // Question-specific recorder
                const mediaRecorder = new MediaRecorder(stream, options);
                mediaRecorderRef.current = mediaRecorder;
                
                mediaRecorder.ondataavailable = (e) => {
                    if (e.data && e.data.size > 0) {
                        recordedChunksRef.current.push(e.data);
                    }
                };
                mediaRecorder.start();

                // Full Interview Recorder (start only once per session)
                if (!fullMediaRecorderRef.current || fullMediaRecorderRef.current.state === 'inactive') {
                    fullRecordedChunksRef.current = [];
                    const fullRecorder = new MediaRecorder(stream, options);
                    fullMediaRecorderRef.current = fullRecorder;
                    fullRecorder.ondataavailable = (e) => {
                        if (e.data && e.data.size > 0) {
                            fullRecordedChunksRef.current.push(e.data);
                        }
                    };
                    fullRecorder.start();
                }
            } catch (err) {
                console.error('MediaRecorder start error:', err);
            }
        }
    };

    // Robust AI Voice Speech Function (Persona-aware + Live Subtitles)
    const speakQuestion = (textToSpeak, personaOverride = null) => {
        if (!('speechSynthesis' in window)) return;
        
        try {
            window.speechSynthesis.cancel();
            window.speechSynthesis.resume();

            const activeQ = isReviewPhase ? reviewQueue[reviewIndex] : questions[currentIndex];
            const targetText = textToSpeak || (activeFollowUp ? activeFollowUp.question : (activeQ ? activeQ.question : ''));
            if (!targetText) return;

            const activePersona = personaOverride || interviewerPersona;
            const utterance = new SpeechSynthesisUtterance(targetText);
            
            utterance.onstart = () => {
                setSubtitleText(targetText);
                setIsAISpeaking(true);
            };
            utterance.onend = () => {
                setIsAISpeaking(false);
                setSubtitleText('');
            };
            utterance.onerror = (e) => {
                console.warn('Speech synthesis error:', e);
                setIsAISpeaking(false);
                setSubtitleText('');
            };

            const triggerSpeak = () => {
                const voices = window.speechSynthesis.getVoices();
                const maleHints = ['ravi', 'david', 'mark', 'daniel', 'alex', 'male', 'guy', 'george'];
                const femaleHints = ['zira', 'samantha', 'victoria', 'female', 'heera', 'hazel', 'susan', 'aria'];
                const hints = activePersona === 'female' ? femaleHints : maleHints;

                const preferredVoice =
                    voices.find((v) => v.lang.startsWith('en') && hints.some((h) => v.name.toLowerCase().includes(h))) ||
                    voices.find((v) => v.name.includes('Google UK English') || v.name.includes('Google US English') || v.lang.startsWith('en'));

                if (preferredVoice) {
                    utterance.voice = preferredVoice;
                }
                utterance.rate = 0.96;
                utterance.pitch = activePersona === 'female' ? 1.08 : 0.95;
                window.speechSynthesis.speak(utterance);
            };

            if (window.speechSynthesis.getVoices().length > 0) {
                triggerSpeak();
            } else {
                window.speechSynthesis.onvoiceschanged = () => {
                    triggerSpeak();
                    window.speechSynthesis.onvoiceschanged = null;
                };
                triggerSpeak();
            }
        } catch (err) {
            console.error('Speech synthesis exception:', err);
            setIsAISpeaking(false);
            setSubtitleText('');
        }
    };

    const handlePersonaChange = (nextPersona) => {
        setInterviewerPersona(nextPersona);
        localStorage.setItem('interviewerPersona', nextPersona);
        if (!isVoiceMuted && !isEvaluating && !feedback && questions.length > 0) {
            const activeQ = isReviewPhase ? reviewQueue[reviewIndex] : questions[currentIndex];
            const text = activeFollowUp ? activeFollowUp.question : activeQ?.question;
            if (text) speakQuestion(text, nextPersona);
        }
    };

    // AI Voice: Speak the current question or follow-up on change if unmuted
    useEffect(() => {
        if (questions.length > 0 && !isEvaluating && !feedback && !isVoiceMuted) {
            speakQuestion();
        } else if (isVoiceMuted && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            setIsAISpeaking(false);
            setSubtitleText('');
        }
        
        return () => {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        };
    }, [currentIndex, isReviewPhase, reviewIndex, activeFollowUp, questions, isEvaluating, feedback, isVoiceMuted]);

    const isRecordingRef = useRef(false);
    const preRecordTextRef = useRef('');

    useEffect(() => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) return;

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
            const spokenText = Array.from(event.results)
                .map(result => result[0].transcript)
                .join('');
            const prefix = preRecordTextRef.current.trim();
            setUserAnswer(prefix ? `${prefix} ${spokenText}` : spokenText);
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            if (event.error !== 'no-speech' && event.error !== 'aborted') {
                isRecordingRef.current = false;
                setIsRecording(false);
            }
        };

        recognition.onend = () => {
            // Auto-restart if user has not explicitly stopped recording
            if (isRecordingRef.current) {
                try {
                    recognition.start();
                } catch (e) {}
            } else {
                setIsRecording(false);
            }
        };

        recognitionRef.current = recognition;

        return () => {
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch (e) {}
            }
        };
    }, []);

    // Load Face API Models
    useEffect(() => {
        const loadModels = async () => {
            try {
                const MODEL_URL = '/models';
                await Promise.all([
                    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                    faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
                ]);
                setModelsLoaded(true);
            } catch (err) {
                console.error("Failed to load face-api models", err);
            }
        };
        loadModels();
    }, []);

    // Proctoring: Tab-Switch Detection
    useEffect(() => {
        const triggerTabWarning = () => {
            const now = Date.now();
            if (now - lastTabWarningRef.current < 1500) return;
            lastTabWarningRef.current = now;
            setTabSwitches((prev) => prev + 1);
            const msg = `Tab switch detected at ${new Date().toLocaleTimeString()}`;
            proctoringWarningsRef.current.push(msg);
            setProctoringWarning('⚠️ Tab switch detected! Please stay on the interview tab.');
            setTimeout(() => setProctoringWarning(''), 4500);
        };

        const handleVisibilityChange = () => {
            if (document.hidden && questions.length > 0) {
                triggerTabWarning();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, [questions.length]);

    // Face Emotion & Face-Presence Proctoring Loop
    useEffect(() => {
        let interval;
        if (modelsLoaded && !cameraError && questions.length > 0) {
            interval = setInterval(async () => {
                if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.readyState === 4) {
                    const video = webcamRef.current.video;
                    const detections = await faceapi
                        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
                        .withFaceExpressions();

                    if (detections) {
                        missingFaceStreakRef.current = 0;
                        if (isRecording) {
                            const expressions = detections.expressions;
                            const highestEmotion = Object.keys(expressions).reduce((a, b) => (expressions[a] > expressions[b] ? a : b));
                            setCurrentEmotion(highestEmotion);
                        } else {
                            setCurrentEmotion('');
                        }
                    } else {
                        setCurrentEmotion('');
                        if (!isEvaluating && !feedback) {
                            missingFaceStreakRef.current += 1;
                            if (missingFaceStreakRef.current === 2) {
                                setFaceMissingAlerts((prev) => prev + 1);
                                const msg = `Face not visible on camera at ${new Date().toLocaleTimeString()}`;
                                proctoringWarningsRef.current.push(msg);
                                setProctoringWarning('⚠️ Face not detected on camera! Please keep your face visible.');
                                setTimeout(() => setProctoringWarning(''), 4500);
                            }
                        }
                    }
                }
            }, 2000);
        } else {
            setCurrentEmotion('');
        }
        return () => clearInterval(interval);
    }, [modelsLoaded, cameraError, isRecording, isEvaluating, feedback, questions.length]);

    // Reset timer & start video recording on new question or follow-up
    useEffect(() => {
        setTimeLeft(activeFollowUp ? 90 : 120);
        recordingStartTimeRef.current = Date.now();
        const timer = setTimeout(() => {
            startQuestionVideoRecorder();
        }, 300);
        return () => clearTimeout(timer);
    }, [currentIndex, isReviewPhase, reviewIndex, activeFollowUp]);

    if (questions.length === 0) {
        return (
            <div className="interview-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
                <h2 style={{ color: '#333' }}>No questions found.</h2>
                <button className="submit-btn" onClick={() => navigate('/upload-resume')} style={{ marginTop: '1rem' }}>Go to Upload</button>
            </div>
        );
    }

    const currentQ = isReviewPhase ? reviewQueue[reviewIndex] : questions[currentIndex];
    const isLastMain = currentIndex === questions.length - 1;
    const isLastReview = isReviewPhase && reviewIndex === reviewQueue.length - 1;
    const isFinalStep = isReviewPhase ? isLastReview : (isLastMain && reviewQueue.length === 0);

    const toggleRecording = () => {
        if (!recognitionRef.current) {
            alert("Your browser does not support Speech Recognition. Please use Google Chrome or Microsoft Edge.");
            return;
        }

        if (isRecording) {
            isRecordingRef.current = false;
            setIsRecording(false);
            handleSubmitResponse();
        } else {
            preRecordTextRef.current = userAnswer;
            recordingStartTimeRef.current = Date.now();
            isRecordingRef.current = true;
            try {
                recognitionRef.current.start();
                startQuestionVideoRecorder();
                setIsRecording(true);
            } catch (e) {
                console.error(e);
            }
        }
    };

    const handleSubmitResponse = async (forcedAnswer = null) => {
        isRecordingRef.current = false;
        if (recognitionRef.current) {
            try { recognitionRef.current.stop(); } catch(e) {}
        }
        setIsRecording(false);
        
        let videoUrl = null;
        
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            const stopRecordingPromise = new Promise((resolve) => {
                mediaRecorderRef.current.onstop = () => {
                    const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
                    resolve(blob);
                };
                mediaRecorderRef.current.stop();
            });
            
            setIsEvaluating(true);
            try {
                const videoBlob = await stopRecordingPromise;
                const formData = new FormData();
                formData.append('video', videoBlob, 'answer.webm');
                
                const uploadRes = await axios.post(apiUrl('/api/interview/upload-video'), formData, {
                    headers: authHeaders({ 'Content-Type': 'multipart/form-data' })
                });
                videoUrl = uploadRes.data.videoUrl;
            } catch (error) {
                console.error("Video upload failed:", error);
            }
        }

        const finalAnswer = typeof forcedAnswer === 'string' ? forcedAnswer : userAnswer;

        if (!finalAnswer.trim()) {
            alert("Please provide an answer before submitting.");
            setIsEvaluating(false);
            return;
        }

        setIsEvaluating(true);
        const targetQuestionText = activeFollowUp ? activeFollowUp.question : currentQ.question;
        const isCurrentlyFollowUp = Boolean(activeFollowUp);
        const isTimedOut = finalAnswer === 'Time ran out. No answer provided.';
        const isMcq = Boolean(currentQ?.options && currentQ.options.length > 0);
        
        try {
            let evaluation = null;

            // Attempt Real-Time LLM SSE Streaming (RTDS) first, fallback to standard JSON endpoint
            try {
                const streamRes = await fetch(apiUrl('/api/ai/evaluate-stream'), {
                    method: 'POST',
                    headers: authHeaders({ 'Content-Type': 'application/json' }),
                    body: JSON.stringify({
                        question: targetQuestionText,
                        answer: finalAnswer
                    })
                });
                if (streamRes.ok && streamRes.body) {
                    const reader = streamRes.body.getReader();
                    const decoder = new TextDecoder();
                    let buffer = '';
                    while (true) {
                        const { value, done } = await reader.read();
                        if (done) break;
                        buffer += decoder.decode(value, { stream: true });
                        const lines = buffer.split('\n\n');
                        buffer = lines.pop() || '';
                        for (const line of lines) {
                            if (line.startsWith('data: ')) {
                                try {
                                    const evt = JSON.parse(line.slice(6));
                                    if (evt.type === 'done' && evt.evaluation) {
                                        evaluation = evt.evaluation;
                                    }
                                } catch (_) {}
                            }
                        }
                    }
                }
            } catch (streamErr) {
                console.warn('SSE stream fallback to standard /evaluate:', streamErr.message);
            }

            if (!evaluation) {
                const response = await axios.post(
                    apiUrl('/api/ai/evaluate'),
                    {
                        question: targetQuestionText,
                        answer: finalAnswer
                    },
                    { headers: authHeaders() }
                );
                evaluation = response.data.evaluation || {};
            }

            setFeedback(evaluation.feedback || 'Answer recorded successfully.');
            
            // WPM calculation
            const durationMinutes = (Date.now() - (recordingStartTimeRef.current || Date.now())) / 60000;
            const wordCount = finalAnswer.trim().split(/\s+/).length;
            const computedWpm = durationMinutes > 0.05 ? Math.round(wordCount / durationMinutes) : 130;

            // Parse evaluation score cleanly (0-10)
            const evalScore = (evaluation.score !== undefined && evaluation.score !== null && !isNaN(evaluation.score)) 
                ? Number(evaluation.score) 
                : 0;

            const currentResult = {
                originalIndex: isReviewPhase ? currentQ.originalIndex : currentIndex,
                questionText: targetQuestionText,
                userAnswer: finalAnswer,
                feedback: evaluation.feedback || 'Answer evaluated.',
                score: evalScore,
                difficulty: currentQ.difficulty || 'Medium',
                followUpQuestion: isCurrentlyFollowUp ? '' : (evaluation.followUpQuestion || ''),
                isFollowUp: isCurrentlyFollowUp,
                videoUrl: videoUrl,
                fillerWords: evaluation.fillerWords || 0,
                wpm: computedWpm
            };
            
            const nextResults = [...interviewResults, currentResult];
            setInterviewResults(nextResults);

            const followUpText = !isCurrentlyFollowUp && !isTimedOut && !isMcq
                ? (evaluation.followUpQuestion || '').trim()
                : '';

            if (followUpText) {
                setTimeout(() => {
                    setIsEvaluating(false);
                    setFeedback(null);
                    setCodeEvaluation(null);
                    setUserAnswer('');
                    setActiveFollowUp({
                        question: followUpText,
                        parentIndex: isReviewPhase ? currentQ.originalIndex : currentIndex
                    });
                }, 2600);
            } else {
                setTimeout(async () => {
                    setActiveFollowUp(null);
                    await advanceAfterQuestion(nextResults);
                }, 3200);
            }
            
        } catch (error) {
            console.error('Error evaluating answer:', error);
            alert("There was an error evaluating your answer. Moving to next question.");
            setActiveFollowUp(null);
            await advanceAfterQuestion(interviewResults);
        }
    };

    const finalizeAndSaveInterview = async (updatedResults) => {
        setIsEvaluating(true);

        let finalFullVideoUrl = null;
        if (fullMediaRecorderRef.current && fullMediaRecorderRef.current.state !== 'inactive') {
            const stopFullPromise = new Promise((resolve) => {
                fullMediaRecorderRef.current.onstop = () => {
                    const blob = new Blob(fullRecordedChunksRef.current, { type: 'video/webm' });
                    resolve(blob);
                };
                fullMediaRecorderRef.current.stop();
            });

            try {
                const fullBlob = await stopFullPromise;
                const fd = new FormData();
                fd.append('video', fullBlob, 'full_interview.webm');
                const upRes = await axios.post(apiUrl('/api/interview/upload-video'), fd, {
                    headers: authHeaders()
                });
                finalFullVideoUrl = upRes.data.videoUrl;
            } catch (e) {
                console.error("Full video upload failed", e);
            }
        }

        try {
            const orderedResults = [...updatedResults]
                .sort((a, b) => (a.originalIndex ?? 0) - (b.originalIndex ?? 0))
                .map(({ originalIndex: _originalIndex, ...rest }) => rest);

            const totalScoreSum = orderedResults.reduce((acc, r) => acc + (typeof r.score === 'number' ? r.score : 0), 0);
            const calcOverallScore = orderedResults.length > 0
                ? Math.min(100, Math.round((totalScoreSum / (orderedResults.length * 10)) * 100))
                : 0;

            const saveRes = await axios.post(
                apiUrl('/api/interview/save'),
                {
                    overallScore: calcOverallScore,
                    fullVideoUrl: finalFullVideoUrl,
                    proctoring: {
                        tabSwitches,
                        faceMissingAlerts,
                        phoneDetections,
                        multiPersonAlerts,
                        eyeContactScore,
                        integrityScore: liveIntegrityScore,
                        warnings: proctoringWarningsRef.current
                    },
                    questions: orderedResults
                },
                { headers: authHeaders() }
            );

            navigate(`/report/${saveRes.data._id}`);
        } catch (e) {
            console.error(e);
            alert('Failed to save report');
            navigate('/dashboard');
        }
    };

    const stopActiveMediaForNext = () => {
        isRecordingRef.current = false;
        if (recognitionRef.current) {
            try { recognitionRef.current.stop(); } catch (e) {}
        }
        setIsRecording(false);

        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            setIsAISpeaking(false);
        }

        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            try {
                mediaRecorderRef.current.onstop = null;
                mediaRecorderRef.current.stop();
            } catch (e) {}
        }
        recordedChunksRef.current = [];
    };

    const advanceAfterQuestion = async (updatedResults) => {
        setIsEvaluating(false);
        setFeedback(null);
        setCodeEvaluation(null);
        setUserAnswer('');

        if (isReviewPhase) {
            if (reviewIndex < reviewQueue.length - 1) {
                setReviewIndex(prev => prev + 1);
            } else {
                await finalizeAndSaveInterview(updatedResults);
            }
        } else if (!isLastMain) {
            setCurrentIndex(prev => prev + 1);
        } else if (reviewQueue.length > 0) {
            setIsReviewPhase(true);
            setReviewIndex(0);
        } else {
            await finalizeAndSaveInterview(updatedResults);
        }
    };

    const handleSkipQuestion = async () => {
        if (isEvaluating || feedback) return;

        stopActiveMediaForNext();

        if (activeFollowUp) {
            setActiveFollowUp(null);
            await advanceAfterQuestion(interviewResults);
            return;
        }

        const skippedResult = {
            originalIndex: isReviewPhase ? currentQ.originalIndex : currentIndex,
            questionText: currentQ.question,
            userAnswer: 'Question skipped by candidate.',
            feedback: 'Question was skipped. Review this topic and practice a concise answer for future interviews.',
            score: 0,
            difficulty: currentQ.difficulty || 'Medium',
            followUpQuestion: '',
            isFollowUp: false,
            videoUrl: null,
            fillerWords: 0,
            wpm: 0
        };

        const updatedResults = [...interviewResults, skippedResult];
        setInterviewResults(updatedResults);
        await advanceAfterQuestion(updatedResults);
    };

    const handleMarkForReview = () => {
        if (isEvaluating || feedback || isReviewPhase) return;

        stopActiveMediaForNext();
        setCodeEvaluation(null);
        setUserAnswer('');

        const reviewItem = {
            ...currentQ,
            originalIndex: currentIndex,
            originalNumber: currentIndex + 1
        };

        setReviewQueue(prev => [...prev, reviewItem]);

        if (!isLastMain) {
            setCurrentIndex(prev => prev + 1);
        } else {
            setIsReviewPhase(true);
            setReviewIndex(0);
        }
    };

    const handlePrev = () => {
        if (isRecording) {
            recognitionRef.current.stop();
            setIsRecording(false);
        }
        if (currentIndex > 0) {
            setCurrentIndex(prev => prev - 1);
            setUserAnswer('');
        }
    };

    const handleEvaluateCode = async () => {
        setEvaluatingCode(true);
        try {
            const res = await axios.post(
                apiUrl('/api/ai/evaluate-code'),
                {
                    question: activeFollowUp ? activeFollowUp.question : currentQ.question,
                    code: codeSnippet,
                    language: codeLanguage
                },
                { headers: authHeaders() }
            );
            setCodeEvaluation(res.data.evaluation);
            setUserAnswer(prev => prev ? `${prev}\n\n[Code Solution (${codeLanguage.toUpperCase()})]:\n${codeSnippet}` : `[Code Solution (${codeLanguage.toUpperCase()})]:\n${codeSnippet}`);
        } catch (err) {
            console.error('Code evaluation error:', err);
            alert('Failed to evaluate code snippet.');
        } finally {
            setEvaluatingCode(false);
        }
    };

    return (
        <div className="interview-shell">
            <AnimatedBackground />
            {/* Header Overlay */}
            <div className="interview-header-float">
                <button className="interview-exit-float" onClick={() => navigate('/dashboard')}>
                    Exit
                </button>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <button 
                        onClick={() => {
                            const newMuteState = !isVoiceMuted;
                            setIsVoiceMuted(newMuteState);
                            if (newMuteState) {
                                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                            } else {
                                speakQuestion();
                            }
                        }}
                        className="interview-exit-float"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', background: isVoiceMuted ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.25)', borderColor: isVoiceMuted ? '#ef4444' : '#10b981' }}
                        title="Toggle AI Voice"
                    >
                        {isVoiceMuted ? <VolumeX size={16} color="#ef4444" /> : <Volume2 size={16} color="#10b981" />}
                        {isVoiceMuted ? 'Voice Muted' : 'AI Voice Active'}
                    </button>
                    <button 
                        onClick={() => setShowCodeEditor(!showCodeEditor)}
                        className="interview-exit-float"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', background: showCodeEditor ? 'rgba(99, 102, 241, 0.3)' : 'rgba(255, 255, 255, 0.15)' }}
                    >
                        <Code size={16} color="#6366f1" /> Code Playground
                    </button>
                </div>
                <div className="interview-timer-float" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: timeLeft <= 30 ? '#ef4444' : 'var(--text-h)', fontWeight: 'bold' }}>
                    <Timer size={18} />
                    {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <span
                        className="interview-progress-float"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            color: rtdsConnected ? '#38bdf8' : '#94a3b8',
                            borderColor: rtdsConnected ? 'rgba(56, 189, 248, 0.45)' : 'rgba(148, 163, 184, 0.3)'
                        }}
                        title={`Vision Engine: ${visionEngine} | Eye Contact: ${eyeContactScore}% | Phone Alerts: ${phoneDetections} | Multi-Person: ${multiPersonAlerts}`}
                    >
                        <Radio size={14} />
                        {rtdsConnected ? 'RTDS Live' : 'RTDS'} • <Eye size={14} /> {eyeContactScore}%
                    </span>
                    <span
                        className="interview-progress-float"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            color: liveIntegrityScore >= 85 ? '#10b981' : liveIntegrityScore >= 60 ? '#f59e0b' : '#ef4444',
                            borderColor: liveIntegrityScore >= 85 ? 'rgba(16, 185, 129, 0.45)' : 'rgba(245, 158, 11, 0.45)'
                        }}
                        title={`Engine: ${visionEngine} | Tabs: ${tabSwitches} | Face Missing: ${faceMissingAlerts} | Phones: ${phoneDetections} | Multi-Person: ${multiPersonAlerts}`}
                    >
                        {liveIntegrityScore >= 85 ? <ShieldCheck size={15} /> : <ShieldAlert size={15} />}
                        Integrity: {liveIntegrityScore}%
                    </span>
                    <ThemeToggleButton />
                    <div className="interview-progress-float" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    {isReviewPhase ? (
                        <span style={{ color: '#38bdf8', fontWeight: '700' }}>
                            Review {reviewIndex + 1} / {reviewQueue.length}
                        </span>
                    ) : (
                        <span>{currentIndex + 1} / {questions.length}</span>
                    )}
                    {!isReviewPhase && reviewQueue.length > 0 && (
                        <span style={{
                            padding: '0.15rem 0.55rem', borderRadius: '10px', fontSize: '0.72rem', fontWeight: '700',
                            background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.45)'
                        }}>
                            🔖 {reviewQueue.length} Review
                        </span>
                    )}
                    <span style={{
                        padding: '0.15rem 0.5rem', borderRadius: '10px', fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase',
                        background: (currentQ?.difficulty || 'Medium') === 'Easy' ? 'rgba(16, 185, 129, 0.25)' : (currentQ?.difficulty || 'Medium') === 'Hard' ? 'rgba(239, 68, 68, 0.25)' : 'rgba(245, 158, 11, 0.25)',
                        color: (currentQ?.difficulty || 'Medium') === 'Easy' ? '#10b981' : (currentQ?.difficulty || 'Medium') === 'Hard' ? '#ef4444' : '#f59e0b',
                        border: `1px solid ${(currentQ?.difficulty || 'Medium') === 'Easy' ? '#10b981' : (currentQ?.difficulty || 'Medium') === 'Hard' ? '#ef4444' : '#f59e0b'}`
                    }}>
                        {(currentQ?.difficulty || 'Medium') === 'Easy' ? '🟢 EASY' : (currentQ?.difficulty || 'Medium') === 'Hard' ? '🔴 HARD' : '🟡 MEDIUM'}
                    </span>
                    </div>
                </div>
            </div>

            {/* Proctoring Live Warning Banner */}
            {proctoringWarning && (
                <div className="proctoring-warning-banner">
                    <ShieldAlert size={17} />
                    <span>{proctoringWarning}</span>
                </div>
            )}

            {/* Top: Video Feeds */}
            <div className="interview-feeds-container">
                {/* User Webcam */}
                <div className="floating-feed user-feed" style={{ position: 'relative' }}>
                    <Webcam 
                        key={selectedCameraId}
                        ref={webcamRef}
                        audio={true}
                        muted={true}
                        mirrored={true} 
                        className="webcam-video" 
                        videoConstraints={
                            selectedCameraId
                                ? { deviceId: { exact: selectedCameraId } }
                                : { facingMode: "user" }
                        }
                        onUserMediaError={(err) => {
                            console.error("Webcam Media Error:", err);
                            setCameraError(true);
                        }}
                        onUserMedia={() => {
                            setCameraError(false);
                            loadCameraDevices();
                            startQuestionVideoRecorder();
                        }}
                    />

                    {availableCameras.length > 1 && (
                        <div style={{ position: 'absolute', top: 10, left: 10, zIndex: 10 }}>
                            <select
                                value={selectedCameraId}
                                onChange={(e) => {
                                    setSelectedCameraId(e.target.value);
                                    setCameraError(false);
                                }}
                                style={{
                                    background: 'rgba(15, 23, 42, 0.88)',
                                    border: '1px solid rgba(56, 189, 248, 0.5)',
                                    borderRadius: '8px',
                                    color: '#38bdf8',
                                    fontSize: '0.74rem',
                                    fontWeight: '600',
                                    padding: '3px 8px',
                                    outline: 'none',
                                    cursor: 'pointer'
                                }}
                                title="Switch to Laptop Camera"
                            >
                                {availableCameras.map((cam, idx) => (
                                    <option key={cam.deviceId || idx} value={cam.deviceId} style={{ background: '#0f172a', color: '#f8fafc' }}>
                                        📷 {cam.label || `Camera ${idx + 1}`}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    
                    {/* Emotion Indicator */}
                    {isRecording && currentEmotion && (
                        <div style={{
                            position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,0.6)', 
                            color: 'white', padding: '4px 10px', borderRadius: '12px', fontSize: '0.85rem',
                            fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px'
                        }}>
                            Emotion: {currentEmotion.charAt(0).toUpperCase() + currentEmotion.slice(1)}
                        </div>
                    )}
                    {cameraError && (
                        <div className="webcam-error-overlay">
                            <p style={{ fontSize: '1.2rem', margin: 0 }}>Camera blocked or not found</p>
                            <p style={{ fontSize: '0.85rem', margin: '4px 0 10px 0', opacity: 0.8 }}>Please select your Laptop Integrated Camera:</p>
                            {availableCameras.length > 0 && (
                                <select
                                    value={selectedCameraId}
                                    onChange={(e) => {
                                        setSelectedCameraId(e.target.value);
                                        setCameraError(false);
                                    }}
                                    style={{
                                        background: '#1e293b', border: '1px solid #38bdf8',
                                        borderRadius: '8px', color: '#f8fafc', padding: '4px 8px', fontSize: '0.8rem',
                                        marginBottom: '10px', outline: 'none'
                                    }}
                                >
                                    {availableCameras.map((cam, idx) => (
                                        <option key={cam.deviceId || idx} value={cam.deviceId}>
                                            {cam.label || `Camera ${idx + 1}`}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>
                    )}
                    {isRecording && userAnswer && (
                        <div className="live-transcription-overlay">
                            {userAnswer}
                        </div>
                    )}
                </div>

                {/* AI Human Interviewer */}
                <div className="floating-feed feed-ai">
                    <AIHumanInterviewer
                        isAISpeaking={isAISpeaking}
                        isRecording={isRecording}
                        isEvaluating={isEvaluating}
                        hasFeedback={Boolean(feedback)}
                        persona={interviewerPersona}
                        onChangePersona={handlePersonaChange}
                        subtitleText={subtitleText}
                    />
                </div>
            </div>

            {/* Bottom: Question Bar and Controls */}
            <div className="interview-bottom-container">
                <div className="question-bar">
                    {isEvaluating ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                            <Loader2 className="spinner" size={32} color="white" />
                            <h3 className="question-text">Evaluating your answer...</h3>
                        </div>
                    ) : feedback ? (
                        <h3 className="question-text" style={{ color: '#10b981' }}>
                            Feedback: {feedback}
                        </h3>
                    ) : (
                        <div style={{ width: '100%' }}>
                            <div style={{ marginBottom: '0.5rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                {activeFollowUp && (
                                    <span style={{
                                        padding: '0.3rem 0.85rem', borderRadius: '14px', fontSize: '0.78rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px',
                                        background: 'rgba(168, 85, 247, 0.25)', color: '#d8b4fe',
                                        border: '1px solid rgba(192, 132, 252, 0.55)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'
                                    }}>
                                        <MessageSquarePlus size={14} /> AI Follow-Up Cross-Question
                                    </span>
                                )}
                                {!activeFollowUp && isReviewPhase && (
                                    <span style={{
                                        padding: '0.3rem 0.8rem', borderRadius: '14px', fontSize: '0.78rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px',
                                        background: 'rgba(56, 189, 248, 0.22)', color: '#38bdf8',
                                        border: '1px solid rgba(56, 189, 248, 0.5)', boxShadow: '0 0 12px rgba(56, 189, 248, 0.25)'
                                    }}>
                                        🔖 Review Round • Originally Q{currentQ.originalNumber}
                                    </span>
                                )}
                                <span style={{ 
                                    padding: '0.3rem 0.8rem', borderRadius: '14px', fontSize: '0.8rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px',
                                    background: (currentQ.difficulty || 'Medium') === 'Easy' ? 'rgba(16, 185, 129, 0.25)' : (currentQ.difficulty || 'Medium') === 'Hard' ? 'rgba(239, 68, 68, 0.25)' : 'rgba(245, 158, 11, 0.25)',
                                    color: (currentQ.difficulty || 'Medium') === 'Easy' ? '#10b981' : (currentQ.difficulty || 'Medium') === 'Hard' ? '#ef4444' : '#f59e0b',
                                    border: `1px solid ${(currentQ.difficulty || 'Medium') === 'Easy' ? 'rgba(16, 185, 129, 0.5)' : (currentQ.difficulty || 'Medium') === 'Hard' ? 'rgba(239, 68, 68, 0.5)' : 'rgba(245, 158, 11, 0.5)'}`,
                                    boxShadow: `0 0 12px ${(currentQ.difficulty || 'Medium') === 'Easy' ? 'rgba(16, 185, 129, 0.3)' : (currentQ.difficulty || 'Medium') === 'Hard' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
                                }}>
                                    {(currentQ.difficulty || 'Medium') === 'Easy' ? '🟢 EASY LEVEL QUESTION' : (currentQ.difficulty || 'Medium') === 'Hard' ? '🔴 HARD LEVEL QUESTION' : '🟡 MEDIUM LEVEL QUESTION'}
                                </span>
                            </div>
                            <h3 className="question-text">
                                {activeFollowUp ? activeFollowUp.question : currentQ.question}
                            </h3>
                            {!activeFollowUp && currentQ.options && currentQ.options.length > 0 && (
                                <div className="options-container" style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', marginTop: '1.5rem', alignItems: 'center' }}>
                                    {currentQ.options.map((opt, idx) => (
                                        <button 
                                            key={idx}
                                            onClick={() => setUserAnswer(opt)}
                                            style={{ 
                                                width: '90%', maxWidth: '600px', padding: '1rem', 
                                                borderRadius: '8px', border: userAnswer === opt ? '2px solid #10b981' : '1px solid var(--border)',
                                                backgroundColor: userAnswer === opt ? 'rgba(16, 185, 129, 0.12)' : 'var(--surface-soft)',
                                                color: 'var(--text-h)', fontSize: '1rem', cursor: 'pointer',
                                                transition: 'all 0.2s ease', textAlign: 'left'
                                            }}
                                        >
                                            <span style={{ fontWeight: 'bold', marginRight: '10px', color: '#10b981' }}>{String.fromCharCode(65 + idx)}.</span>
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Typed / Live Spoken Answer Box (for non-MCQ questions) */}
                {!isEvaluating && !feedback && currentQ && (activeFollowUp || !(currentQ.options && currentQ.options.length > 0)) && (
                    <div className="answer-card">
                        <div className="answer-card-header">
                            <span className="answer-card-title">
                                <PenLine size={16} />
                                {isRecording ? 'Listening & Transcribing (You can also edit below)' : 'Write Your Answer (or use Speak Answer)'}
                            </span>
                            <span className="answer-card-wordcount">
                                {userAnswer.trim() ? userAnswer.trim().split(/\s+/).length : 0} words
                            </span>
                        </div>
                        <textarea
                            className={`answer-textarea ${isRecording ? 'recording-active' : ''}`}
                            rows={4}
                            value={userAnswer}
                            onChange={(e) => setUserAnswer(e.target.value)}
                            placeholder="Type your answer here... AI will mark your score (0-10) strictly based on what you write or speak."
                            disabled={isEvaluating || Boolean(feedback)}
                        />
                    </div>
                )}

                {/* Code Playground Option */}
                {showCodeEditor && (
                    <div style={{ width: '90%', maxWidth: '800px', margin: '1rem auto 0 auto', background: '#1e293b', border: '1px solid rgba(99, 102, 241, 0.4)', borderRadius: '12px', padding: '1rem', color: 'white', textAlign: 'left' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                            <div style={{ fontWeight: '600', color: '#6366f1', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <Code size={18} /> Live Code Playground
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                <select 
                                    value={codeLanguage} 
                                    onChange={(e) => setCodeLanguage(e.target.value)}
                                    style={{ background: '#0f172a', color: 'white', border: '1px solid rgba(255,255,255,0.2)', padding: '0.3rem 0.6rem', borderRadius: '6px', fontSize: '0.85rem' }}
                                >
                                    <option value="javascript">JavaScript</option>
                                    <option value="python">Python</option>
                                    <option value="cpp">C++</option>
                                    <option value="java">Java</option>
                                </select>
                                <button 
                                    onClick={handleEvaluateCode}
                                    disabled={evaluatingCode}
                                    style={{ background: '#6366f1', color: 'white', border: 'none', padding: '0.35rem 0.8rem', borderRadius: '6px', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                >
                                    <Play size={14} /> {evaluatingCode ? 'Evaluating...' : 'Run & Evaluate Code'}
                                </button>
                            </div>
                        </div>

                        <textarea 
                            value={codeSnippet}
                            onChange={(e) => setCodeSnippet(e.target.value)}
                            rows={8}
                            style={{ 
                                width: '100%', background: '#0f172a', color: '#38bdf8', 
                                fontFamily: 'monospace', fontSize: '0.9rem', padding: '0.75rem', 
                                border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', outline: 'none',
                                resize: 'vertical'
                            }}
                        />

                        {codeEvaluation && (
                            <div style={{ marginTop: '0.75rem', padding: '0.75rem', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '8px', fontSize: '0.85rem' }}>
                                <div style={{ fontWeight: '700', color: '#10b981', display: 'flex', justifyContent: 'space-between' }}>
                                    <span>Score: {codeEvaluation.score}/10 | Big-O: {codeEvaluation.timeComplexity}</span>
                                    <span>{codeEvaluation.isCorrect ? '✓ Logic Correct' : '⚠️ Has Issues'}</span>
                                </div>
                                <p style={{ margin: '0.3rem 0 0 0', color: '#cbd5e1' }}>{codeEvaluation.feedback}</p>
                            </div>
                        )}
                    </div>
                )}

                <div className="controls-bar">
                    {isRecording && (
                        <div className="recording-status">
                            <div className="recording-dot"></div>
                            Recording - You can submit anytime
                        </div>
                    )}
                    
                    <div className="action-buttons">
                        {!activeFollowUp && currentQ && currentQ.options && currentQ.options.length > 0 ? (
                            <button 
                                className="submit-btn"
                                onClick={() => handleSubmitResponse()}
                                disabled={isEvaluating || feedback || !userAnswer}
                            >
                                <Send size={20} /> Submit Answer
                            </button>
                        ) : isRecording ? (
                            <button 
                                className="submit-btn recording"
                                onClick={() => handleSubmitResponse()}
                                disabled={isEvaluating || feedback}
                            >
                                <Send size={20} /> Stop Speaking &amp; Submit Answer
                            </button>
                        ) : (
                            <>
                                <button 
                                    className="submit-btn"
                                    onClick={() => handleSubmitResponse()}
                                    disabled={isEvaluating || Boolean(feedback) || !userAnswer.trim()}
                                    title={userAnswer.trim() ? 'Submit your written answer for AI marking' : 'Type or speak an answer first'}
                                >
                                    <Send size={19} /> Submit Answer
                                </button>
                                <button 
                                    type="button"
                                    className="speak-btn"
                                    onClick={toggleRecording}
                                    disabled={isEvaluating || Boolean(feedback)}
                                >
                                    <Mic size={18} /> Speak Answer
                                </button>
                            </>
                        )}
                        {!isReviewPhase && !activeFollowUp && (
                            <button
                                type="button"
                                className="review-btn"
                                onClick={handleMarkForReview}
                                disabled={isEvaluating || Boolean(feedback)}
                                title="Mark this question for review and answer it after the remaining questions"
                            >
                                <BookmarkPlus size={18} />
                                Review Later
                            </button>
                        )}
                        <button
                            type="button"
                            className="skip-btn"
                            onClick={handleSkipQuestion}
                            disabled={isEvaluating || Boolean(feedback)}
                            title="Skip this question if you don't know the answer"
                        >
                            <SkipForward size={18} />
                            {activeFollowUp ? 'Skip Follow-Up' : (isFinalStep ? 'Skip & Finish' : 'Skip Question')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Interview;
