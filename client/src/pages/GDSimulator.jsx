import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Webcam from 'react-webcam';
import axios from 'axios';
import * as faceapi from 'face-api.js';
import {
    Users, Mic, MicOff, Volume2, VolumeX, Sparkles, Clock, ArrowRight,
    CheckCircle2, AlertCircle, RefreshCw, MessageSquare, Flame, ChevronRight,
    Trophy, Play, Shield
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { apiUrl } from '../config/api';
import './GDSimulator.css';

const API_BASE = apiUrl('/api/gd');

function GDSimulator() {
    const navigate = useNavigate();

    // App Stages: 'setup' | 'arena' | 'evaluating'
    const [stage, setStage] = useState('setup');

    // Topics & Setup State
    const [categories] = useState(['All', 'Tech & AI', 'Business & Economy', 'Social Issues', 'Current Affairs', 'Abstract & Ethics']);
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [topicsList, setTopicsList] = useState([]);
    const [selectedTopic, setSelectedTopic] = useState(null);
    const [isGeneratingTopic, setIsGeneratingTopic] = useState(false);
    const [customIdeaInput, setCustomIdeaInput] = useState('');
    const [loadingSpeeches, setLoadingSpeeches] = useState(false);

    // College Placement Cell State
    const [targetDrive, setTargetDrive] = useState('TCS NQT Campus Track');
    const [collegeRollNo, setCollegeRollNo] = useState(() => localStorage.getItem('userRollNo') || '21CS042');
    const [department, setDepartment] = useState(() => localStorage.getItem('userDepartment') || 'Computer Science & Engineering');

    // Arena State
    const [user, setUser] = useState(null);
    const [activeSpeakerIndex, setActiveSpeakerIndex] = useState(null); // null = floor open, 0 = Rohan, 1 = Ananya, 2 = Vikram, 99 = User
    const [botSpeeches, setBotSpeeches] = useState([]);
    const [isVoiceMuted, setIsVoiceMuted] = useState(false);
    const [isUserSpeaking, setIsUserSpeaking] = useState(false);
    const [userTranscript, setUserTranscript] = useState('');
    const [userSpeakingSeconds, setUserSpeakingSeconds] = useState(0); // target: 120s (2 mins)
    const [globalTimeRemaining, setGlobalTimeRemaining] = useState(600); // 10 min discussion
    const [discussionLog, setDiscussionLog] = useState([]);

    // Face Analysis State
    const [modelsLoaded, setModelsLoaded] = useState(false);
    const [currentEmotion, setCurrentEmotion] = useState('Attentive');
    const emotionCountsRef = useRef({ confident: 0, neutral: 0, nervous: 0, happy: 0 });

    const [cameraError, setCameraError] = useState(false);
    const [camRetryKey, setCamRetryKey] = useState(0);
    const [availableCameras, setAvailableCameras] = useState([]);
    const [selectedCameraId, setSelectedCameraId] = useState('');

    // References
    const recognitionRef = useRef(null);
    const webcamRef = useRef(null);
    const isUserSpeakingRef = useRef(false);
    const userTimerRef = useRef(null);
    const globalTimerRef = useRef(null);

    // Camera Enumeration: Prioritize Laptop Integrated Camera over Phone Link / Virtual
    const loadCameraDevices = async () => {
        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoInputs = devices.filter(d => d.kind === 'videoinput');
            setAvailableCameras(videoInputs);

            if (videoInputs.length > 0) {
                // Find laptop's integrated camera (ignore phone / droid / link to windows)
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
            console.warn('Could not enumerate cameras:', err);
        }
    };

    // Initial Load: User & Curated Topics
    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            try {
                setUser(JSON.parse(storedUser));
            } catch (e) {
                console.error(e);
            }
        }
        fetchTopics('All');
        loadFaceModels();
        loadCameraDevices();

        return () => {
            if (window.speechSynthesis) window.speechSynthesis.cancel();
            if (recognitionRef.current) {
                try { recognitionRef.current.stop(); } catch (e) {}
            }
            if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.srcObject) {
                try {
                    webcamRef.current.video.srcObject.getTracks().forEach(track => track.stop());
                } catch (e) {}
            }
            clearInterval(userTimerRef.current);
            clearInterval(globalTimerRef.current);
        };
    }, []);

    // Load Face-API models
    const loadFaceModels = async () => {
        try {
            const MODEL_URL = '/models';
            await Promise.all([
                faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
            ]);
            setModelsLoaded(true);
        } catch (err) {
            console.warn('Face models load notice:', err.message);
        }
    };

    // Face Emotion Real-time Tracker Loop
    useEffect(() => {
        let interval;
        if (stage === 'arena' && modelsLoaded) {
            interval = setInterval(async () => {
                if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.readyState === 4) {
                    try {
                        const detections = await faceapi.detectSingleFace(
                            webcamRef.current.video,
                            new faceapi.TinyFaceDetectorOptions()
                        ).withFaceExpressions();

                        if (detections && detections.expressions) {
                            const exp = detections.expressions;
                            const dominant = Object.keys(exp).reduce((a, b) => exp[a] > exp[b] ? a : b);
                            
                            // Map to candidate traits
                            if (dominant === 'happy' || dominant === 'neutral') {
                                setCurrentEmotion('Confident 😊');
                                emotionCountsRef.current.confident += 1;
                            } else if (dominant === 'surprised' || dominant === 'fearful' || dominant === 'sad') {
                                setCurrentEmotion('Nervous 😟');
                                emotionCountsRef.current.nervous += 1;
                            } else {
                                setCurrentEmotion('Composed 😐');
                                emotionCountsRef.current.neutral += 1;
                            }
                        }
                    } catch (e) {}
                }
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [stage, modelsLoaded]);

    // Fetch Topics from Backend
    const fetchTopics = async (cat) => {
        try {
            const res = await axios.get(`${API_BASE}/topics?category=${cat || 'All'}`);
            if (res.data && res.data.topics) {
                setTopicsList(res.data.topics);
                if (!selectedTopic && res.data.topics.length > 0) {
                    setSelectedTopic(res.data.topics[0]);
                }
            }
        } catch (err) {
            console.error('Failed to fetch topics:', err);
        }
    };

    // AI Generate Dynamic Topic
    const handleGenerateTopicWithAI = async () => {
        setIsGeneratingTopic(true);
        try {
            const res = await axios.post(`${API_BASE}/generate-topic`, {
                category: selectedCategory === 'All' ? 'Tech & AI' : selectedCategory,
                customPrompt: customIdeaInput
            });
            if (res.data && res.data.topic) {
                const newTopic = {
                    id: `ai-gen-${Date.now()}`,
                    topic: res.data.topic,
                    category: res.data.category,
                    contextBackground: res.data.contextBackground,
                    pointers: res.data.pointers || []
                };
                setTopicsList(prev => [newTopic, ...prev]);
                setSelectedTopic(newTopic);
            }
        } catch (err) {
            alert('Failed to generate topic with AI. Please choose from the curated library.');
        } finally {
            setIsGeneratingTopic(false);
        }
    };

    // Speech-to-Text Setup
    const setupSpeechRecognition = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) return null;

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
            const transcript = Array.from(event.results)
                .map(r => r[0].transcript)
                .join('');
            setUserTranscript(transcript);
        };

        recognition.onerror = (e) => {
            if (e.error !== 'no-speech') {
                console.warn('Speech Recognition error:', e.error);
            }
        };

        recognition.onend = () => {
            if (isUserSpeakingRef.current) {
                try { recognition.start(); } catch (err) {}
            }
        };

        return recognition;
    };

    // Bot Text-to-Speech Voice Engine
    const speakText = (text, onEndCallback) => {
        if (!('speechSynthesis' in window) || isVoiceMuted) {
            if (onEndCallback) setTimeout(onEndCallback, 3000);
            return;
        }

        try {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            const voices = window.speechSynthesis.getVoices();
            const engVoice = voices.find(v => v.lang.startsWith('en')) || voices[0];
            if (engVoice) utterance.voice = engVoice;
            utterance.rate = 1.0;
            utterance.pitch = 1.0;

            utterance.onend = () => {
                if (onEndCallback) onEndCallback();
            };

            utterance.onerror = () => {
                if (onEndCallback) onEndCallback();
            };

            window.speechSynthesis.speak(utterance);
        } catch (e) {
            console.error('Speech synthesis exception:', e);
            if (onEndCallback) onEndCallback();
        }
    };

    // Launch GD Arena
    const handleStartDiscussion = async () => {
        if (!selectedTopic) return;
        setLoadingSpeeches(true);

        try {
            const res = await axios.post(`${API_BASE}/generate-bot-speeches`, {
                topic: selectedTopic.topic,
                contextBackground: selectedTopic.contextBackground
            });

            const speeches = res.data.botSpeeches || [];
            setBotSpeeches(speeches);
            setStage('arena');
            setGlobalTimeRemaining(600); // 10 minutes
            setUserSpeakingSeconds(0);
            setUserTranscript('');

            // Global 10-Minute GD Timer
            globalTimerRef.current = setInterval(() => {
                setGlobalTimeRemaining(prev => {
                    if (prev <= 1) {
                        clearInterval(globalTimerRef.current);
                        handleConcludeDiscussion();
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);

            // Sequentially trigger Bot 1 opening speech
            setTimeout(() => {
                triggerBotTurn(0, speeches);
            }, 1200);

        } catch (err) {
            console.error('Failed to start GD session:', err);
            alert('Failed to initialize AI peer participants. Check your backend server.');
        } finally {
            setLoadingSpeeches(false);
        }
    };

    // Bot Speaking Turn Sequence
    const triggerBotTurn = (botIndex, speeches) => {
        if (botIndex >= speeches.length) {
            // All bots finished opening remarks. Open floor to user!
            setActiveSpeakerIndex(null);
            return;
        }

        const bot = speeches[botIndex];
        setActiveSpeakerIndex(botIndex);
        setDiscussionLog(prev => [...prev, { speaker: bot.name, text: bot.speech, isAI: true }]);

        speakText(bot.speech, () => {
            // Next bot speaks after a 2-second natural pause, unless user took the floor
            setTimeout(() => {
                if (!isUserSpeakingRef.current) {
                    triggerBotTurn(botIndex + 1, speeches);
                }
            }, 2000);
        });
    };

    // User Takes the Floor (2-Minute Slot)
    const handleClaimFloor = () => {
        if (isUserSpeaking) return;

        // Stop any AI bot currently speaking
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        setActiveSpeakerIndex(99); // 99 represents Human User
        setIsUserSpeaking(true);
        isUserSpeakingRef.current = true;

        // Initialize Speech Recognition
        if (!recognitionRef.current) {
            recognitionRef.current = setupSpeechRecognition();
        }
        if (recognitionRef.current) {
            try { recognitionRef.current.start(); } catch (e) {}
        }

        // Start user 2-minute timer
        clearInterval(userTimerRef.current);
        userTimerRef.current = setInterval(() => {
            setUserSpeakingSeconds(prev => {
                if (prev >= 120) {
                    // 2 minutes quota reached!
                    handlePassFloor();
                    return 120;
                }
                return prev + 1;
            });
        }, 1000);
    };

    // User Yields / Passes the Floor
    const handlePassFloor = () => {
        setIsUserSpeaking(false);
        isUserSpeakingRef.current = false;
        clearInterval(userTimerRef.current);

        if (recognitionRef.current) {
            try { recognitionRef.current.stop(); } catch (e) {}
        }

        // Add user statement to log
        if (userTranscript.trim()) {
            setDiscussionLog(prev => [...prev, {
                speaker: user?.name || 'You (Candidate)',
                text: userTranscript,
                isAI: false
            }]);
        }

        setActiveSpeakerIndex(null); // Floor is open
    };

    // Conclude GD & Trigger Evaluation
    const handleConcludeDiscussion = async () => {
        handlePassFloor();
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        clearInterval(globalTimerRef.current);
        setStage('evaluating');

        // Compile emotion statistics
        const totalEmotions = (emotionCountsRef.current.confident + emotionCountsRef.current.neutral + emotionCountsRef.current.nervous) || 1;
        const emotionSummary = {
            confident: Math.round((emotionCountsRef.current.confident / totalEmotions) * 100),
            neutral: Math.round((emotionCountsRef.current.neutral / totalEmotions) * 100),
            nervous: Math.round((emotionCountsRef.current.nervous / totalEmotions) * 100)
        };

        try {
            const res = await axios.post(`${API_BASE}/evaluate`, {
                topic: selectedTopic.topic,
                speechTranscript: userTranscript,
                speakingTimeSeconds: userSpeakingSeconds,
                allottedTimeSeconds: 120, // 2-min quota
                facialEmotions: emotionSummary,
                discussionHistory: discussionLog
            });

            if (res.data && res.data.evaluation) {
                const evalData = res.data.evaluation;
                const fullSessionData = {
                    topic: selectedTopic.topic,
                    category: selectedTopic.category,
                    companyDrive: targetDrive,
                    collegeRollNo: collegeRollNo,
                    department: department,
                    contextBackground: selectedTopic.contextBackground,
                    candidateName: user?.name || 'Candidate',
                    evaluation: evalData,
                    botParticipants: botSpeeches,
                    discussionLog: discussionLog,
                    date: new Date().toISOString()
                };

                // Save to localStorage for the Report Page
                localStorage.setItem('currentGDEvaluation', JSON.stringify(fullSessionData));

                // Save to MongoDB
                try {
                    await axios.post(`${API_BASE}/save-session`, {
                        topic: selectedTopic.topic,
                        category: selectedTopic.category,
                        companyDrive: targetDrive,
                        collegeRollNo: collegeRollNo,
                        department: department,
                        contextBackground: selectedTopic.contextBackground,
                        participants: [
                            {
                                userId: user?.id || user?._id || null,
                                name: user?.name || 'Candidate',
                                collegeRollNo: collegeRollNo,
                                department: department,
                                companyDrive: targetDrive,
                                isAI: false,
                                speakingTimeSeconds: userSpeakingSeconds,
                                allottedTimeSeconds: 120,
                                timeUtilizationPercent: evalData.timeUtilizationPercent,
                                speechTranscript: userTranscript,
                                metrics: {
                                    wpm: evalData.wpm,
                                    fillerWords: evalData.fillerWordsCount,
                                    topicRelevance: evalData.topicRelevance,
                                    sentiment: evalData.sentiment,
                                    facialConfidence: emotionSummary.confident
                                },
                                assignedRole: evalData.assignedRole,
                                placementVerdict: evalData.placementVerdict,
                                overallScore: evalData.scores.overallScore,
                                strengths: evalData.strengths,
                                improvements: evalData.improvements,
                                detailedFeedback: evalData.summaryRemark
                            }
                        ],
                        discussionTurns: discussionLog.map(d => ({
                            speakerName: d.speaker,
                            isAI: d.isAI,
                            text: d.text
                        }))
                    });
                } catch (saveErr) {
                    console.warn('Session save to database notice:', saveErr.message);
                }

                // Navigate to GD Report Page
                navigate('/gd-report');
            }
        } catch (err) {
            console.error('Evaluation failed:', err);
            alert('Failed to evaluate GD session. Please retry or check backend.');
            setStage('arena');
        }
    };

    // Format Seconds to MM:SS
    const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    // Calculate live Words Per Minute (WPM)
    const wordCount = userTranscript.trim() ? userTranscript.trim().split(/\s+/).length : 0;
    const currentWPM = userSpeakingSeconds > 0 ? Math.round((wordCount / (userSpeakingSeconds / 60))) : 0;
    const timeUtilizationPct = Math.min(100, Math.round((userSpeakingSeconds / 120) * 100));

    // -------------------------------------------------------------
    // RENDER: SETUP STAGE
    // -------------------------------------------------------------
    if (stage === 'setup') {
        return (
            <div className="gd-shell">
                <AnimatedBackground />
                <header className="gd-header">
                    <div className="gd-brand">
                        <Users size={24} color="#38bdf8" />
                        <span>AI-Based Group Discussion Arena</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <ThemeToggleButton />
                        <button onClick={() => navigate('/dashboard')} className="gd-category-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                            <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /> Back to Dashboard
                        </button>
                    </div>
                </header>

                <main className="gd-setup-container">
                    <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                        <div className="gd-hero-badge">
                            <Sparkles size={16} /> Multi-Participant AI GD Simulator
                        </div>
                        <h1 style={{ fontSize: '2.5rem', fontWeight: '800', margin: '0.5rem 0', background: 'linear-gradient(135deg, #f8fafc, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                            Master Your 2-Minute GD Speaking Slot
                        </h1>
                        <p style={{ color: '#94a3b8', fontSize: '1rem', maxWidth: '650px', margin: '0 auto', lineHeight: '1.6' }}>
                            Debate with 3 AI peer participants. The system tracks your speaking quota (2 mins / 10 min discussion), speech pace, facial composure, and topic relevance in real time.
                        </p>
                    </div>

                    {/* College Placement Cell Configuration Panel */}
                    <div style={{
                        background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.8))',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        borderRadius: '16px', padding: '1.5rem', marginBottom: '2rem',
                        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#38bdf8', fontWeight: '800', fontSize: '1rem' }}>
                                <Shield size={18} /> College Placement Cell (T&P Drive Mode)
                            </div>
                            <span style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', borderRadius: '6px', fontWeight: '700' }}>
                                ON-CAMPUS SELECTION CRITERIA
                            </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: '0.35rem', fontWeight: '600' }}>
                                    Target Company Drive Track:
                                </label>
                                <select
                                    value={targetDrive}
                                    onChange={(e) => setTargetDrive(e.target.value)}
                                    style={{
                                        width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(255, 255, 255, 0.15)',
                                        borderRadius: '10px', padding: '0.65rem 0.9rem', color: '#f8fafc', fontSize: '0.88rem', outline: 'none'
                                    }}
                                >
                                    <option value="TCS NQT Campus Drive">TCS NQT Campus Drive</option>
                                    <option value="Deloitte Consulting Case Study">Deloitte Consulting Case Study</option>
                                    <option value="Infosys / Wipro Mass IT Drive">Infosys / Wipro Mass IT Drive</option>
                                    <option value="Product Tech FAANG Track">Product Tech FAANG Track</option>
                                    <option value="General College Placement Filter">General College Placement Filter</option>
                                </select>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: '0.35rem', fontWeight: '600' }}>
                                    College Roll / Enrollment No:
                                </label>
                                <input
                                    type="text"
                                    value={collegeRollNo}
                                    onChange={(e) => {
                                        setCollegeRollNo(e.target.value);
                                        localStorage.setItem('userRollNo', e.target.value);
                                    }}
                                    placeholder="e.g. 21CS042"
                                    style={{
                                        width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(255, 255, 255, 0.15)',
                                        borderRadius: '10px', padding: '0.65rem 0.9rem', color: '#f8fafc', fontSize: '0.88rem', outline: 'none', boxSizing: 'border-box'
                                    }}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: '0.35rem', fontWeight: '600' }}>
                                    Branch / Department:
                                </label>
                                <select
                                    value={department}
                                    onChange={(e) => {
                                        setDepartment(e.target.value);
                                        localStorage.setItem('userDepartment', e.target.value);
                                    }}
                                    style={{
                                        width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(255, 255, 255, 0.15)',
                                        borderRadius: '10px', padding: '0.65rem 0.9rem', color: '#f8fafc', fontSize: '0.88rem', outline: 'none'
                                    }}
                                >
                                    <option value="Computer Science & Engineering">Computer Science (CSE)</option>
                                    <option value="Information Technology">Information Technology (IT)</option>
                                    <option value="AI & Data Science">AI & Data Science (AIDS)</option>
                                    <option value="Electronics & Communication">Electronics & Comm (ECE)</option>
                                    <option value="Mechanical Engineering">Mechanical Engineering</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Category Filter Pills */}
                    <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '2rem' }}>
                        {categories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => {
                                    setSelectedCategory(cat);
                                    fetchTopics(cat);
                                }}
                                className={`gd-category-pill ${selectedCategory === cat ? 'active' : ''}`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    {/* AI Custom Topic Generator Box */}
                    <div style={{
                        background: 'rgba(30, 41, 59, 0.45)', border: '1px solid rgba(99, 102, 241, 0.3)',
                        borderRadius: '16px', padding: '1.25rem 1.5rem', marginBottom: '2rem',
                        display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap'
                    }}>
                        <div style={{ flex: 1, minWidth: '280px' }}>
                            <div style={{ fontSize: '0.88rem', fontWeight: '700', color: '#a5b4fc', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <Sparkles size={16} /> Generate Custom GD Topic with Groq AI
                            </div>
                            <input
                                type="text"
                                value={customIdeaInput}
                                onChange={(e) => setCustomIdeaInput(e.target.value)}
                                placeholder="E.g., Quantum Computing ethics, Moon missions, EV subsidies..."
                                style={{
                                    width: '100%', background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.15)',
                                    borderRadius: '10px', padding: '0.65rem 1rem', color: '#f8fafc', fontSize: '0.9rem', outline: 'none'
                                }}
                            />
                        </div>
                        <button
                            onClick={handleGenerateTopicWithAI}
                            disabled={isGeneratingTopic}
                            className="gd-btn-speak"
                            style={{ padding: '0.75rem 1.5rem', fontSize: '0.9rem', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', height: '44px', marginTop: '1.25rem' }}
                        >
                            {isGeneratingTopic ? <RefreshCw size={18} className="spin" /> : <Sparkles size={18} />}
                            <span>{isGeneratingTopic ? 'Generating...' : 'Generate Topic'}</span>
                        </button>
                    </div>

                    {/* Topic Selection Grid */}
                    <h3 style={{ fontSize: '1.2rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <MessageSquare size={20} color="#38bdf8" /> Select Discussion Topic ({topicsList.length})
                    </h3>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1.2rem', marginBottom: '2.5rem' }}>
                        {topicsList.map(t => (
                            <div
                                key={t.id}
                                onClick={() => setSelectedTopic(t)}
                                className={`gd-topic-card ${selectedTopic?.id === t.id ? 'selected' : ''}`}
                            >
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                        <span className="gd-role-tag">{t.category}</span>
                                        {selectedTopic?.id === t.id && (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#10b981', fontSize: '0.8rem', fontWeight: '700' }}>
                                                <CheckCircle2 size={16} /> Selected
                                            </span>
                                        )}
                                    </div>
                                    <h4 style={{ margin: '0 0 0.65rem 0', fontSize: '1.05rem', fontWeight: '700', lineHeight: '1.4' }}>
                                        {t.topic}
                                    </h4>
                                    <p style={{ fontSize: '0.84rem', color: '#94a3b8', lineHeight: '1.5', margin: '0 0 1rem 0' }}>
                                        {t.contextBackground}
                                    </p>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '0.75rem' }}>
                                    {(t.pointers || []).slice(0, 2).map((p, i) => (
                                        <div key={i} style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                            <span style={{ color: '#38bdf8' }}>•</span> {p}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Launch Action Bar */}
                    <div style={{
                        position: 'sticky', bottom: '20px', background: 'rgba(15, 23, 42, 0.9)',
                        backdropFilter: 'blur(16px)', border: '1px solid rgba(99, 102, 241, 0.4)',
                        borderRadius: '20px', padding: '1.25rem 2rem', display: 'flex', justifyContent: 'space-between',
                        alignItems: 'center', boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)'
                    }}>
                        <div>
                            <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Selected Topic for 10-Minute GD:</div>
                            <div style={{ fontSize: '1.05rem', fontWeight: '700', color: '#f8fafc', maxWidth: '600px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {selectedTopic?.topic || 'Please select a topic above'}
                            </div>
                        </div>
                        <button
                            onClick={handleStartDiscussion}
                            disabled={!selectedTopic || loadingSpeeches}
                            className="gd-btn-speak"
                            style={{ padding: '0.9rem 2rem', fontSize: '1.05rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
                        >
                            {loadingSpeeches ? <RefreshCw size={20} className="spin" /> : <Play size={20} />}
                            <span>{loadingSpeeches ? 'Initializing AI Peers...' : 'Enter GD Arena'}</span>
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    // -------------------------------------------------------------
    // RENDER: EVALUATING SCREEN
    // -------------------------------------------------------------
    if (stage === 'evaluating') {
        return (
            <div className="gd-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
                <AnimatedBackground />
                <div style={{ textAlign: 'center', maxWidth: '500px', padding: '2rem' }}>
                    <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.2)', border: '2px solid #6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
                        <RefreshCw size={36} color="#6366f1" className="spin" />
                    </div>
                    <h2 style={{ fontSize: '1.8rem', fontWeight: '800', marginBottom: '0.75rem' }}>Evaluating Group Discussion...</h2>
                    <p style={{ color: '#94a3b8', fontSize: '0.95rem', lineHeight: '1.6' }}>
                        AI is measuring your 2-minute time utilization, speech pace (WPM), topic relevance score, facial emotion composure, and assigning your GD role badge.
                    </p>
                </div>
            </div>
        );
    }

    // -------------------------------------------------------------
    // RENDER: ARENA VIEW (4-Tile Video Grid)
    // -------------------------------------------------------------
    return (
        <div className="gd-shell">
            <AnimatedBackground />

            {/* Header */}
            <header className="gd-header">
                <div className="gd-brand">
                    <Users size={22} color="#38bdf8" />
                    <span>AI Group Discussion Arena</span>
                    <span className="gd-live-badge">
                        <span className="gd-pulse-dot" /> LIVE DISCUSSION
                    </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <ThemeToggleButton />
                    {/* Discussion Countdown Timer */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255, 255, 255, 0.08)', padding: '0.45rem 0.9rem', borderRadius: '10px' }}>
                        <Clock size={18} color="#f59e0b" />
                        <span style={{ fontWeight: '700', fontSize: '0.95rem' }}>{formatTime(globalTimeRemaining)}</span>
                        <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Session Time</span>
                    </div>

                    {/* Voice Mute Button */}
                    <button
                        onClick={() => {
                            if (!isVoiceMuted && window.speechSynthesis) window.speechSynthesis.cancel();
                            setIsVoiceMuted(!isVoiceMuted);
                        }}
                        className="gd-category-pill"
                        style={{ padding: '0.5rem', borderRadius: '50%' }}
                        title={isVoiceMuted ? 'Unmute AI Peers' : 'Mute AI Peers'}
                    >
                        {isVoiceMuted ? <VolumeX size={18} color="#ef4444" /> : <Volume2 size={18} color="#10b981" />}
                    </button>

                    {/* Conclude Button */}
                    <button onClick={handleConcludeDiscussion} className="gd-btn-conclude">
                        <Trophy size={16} /> Conclude & View Report
                    </button>
                </div>
            </header>

            {/* Arena Main Container */}
            <main className="gd-arena-container">
                {/* Topic Announcement Bar */}
                <div className="gd-topic-banner">
                    <div>
                        <span className="gd-role-tag" style={{ marginRight: '0.75rem' }}>{selectedTopic?.category}</span>
                        <strong style={{ fontSize: '1.1rem', color: '#f8fafc' }}>{selectedTopic?.topic}</strong>
                    </div>
                    <div style={{ fontSize: '0.85rem', color: '#a5b4fc', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <Clock size={16} /> Quota: 2 Mins / Candidate
                    </div>
                </div>

                {/* 4-Tile Video Grid */}
                <div className="gd-video-grid">
                    {/* TILE 1: HUMAN CANDIDATE (USER) */}
                    <div className={`gd-participant-tile ${isUserSpeaking ? 'user-speaking' : ''}`}>
                        <div className="gd-tile-overlay-top">
                            <div className="gd-name-pill">
                                <span>{user?.name || 'You (Candidate)'}</span>
                                <span className="gd-role-tag" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.4)' }}>
                                    Human Participant
                                </span>
                            </div>
                            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                {availableCameras.length > 1 && (
                                    <select
                                        value={selectedCameraId}
                                        onChange={(e) => {
                                            setSelectedCameraId(e.target.value);
                                            setCameraError(false);
                                        }}
                                        style={{
                                            background: 'rgba(15, 23, 42, 0.9)',
                                            border: '1px solid rgba(56, 189, 248, 0.4)',
                                            borderRadius: '8px',
                                            color: '#38bdf8',
                                            fontSize: '0.74rem',
                                            fontWeight: '700',
                                            padding: '0.2rem 0.45rem',
                                            maxWidth: '140px',
                                            outline: 'none',
                                            cursor: 'pointer'
                                        }}
                                        title="Switch Camera Device (Laptop Webcam / Phone Camera)"
                                    >
                                        {availableCameras.map((cam, idx) => (
                                            <option key={cam.deviceId || idx} value={cam.deviceId} style={{ background: '#0f172a', color: '#f8fafc' }}>
                                                📷 {cam.label || `Camera ${idx + 1}`}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <span className="gd-name-pill" style={{ fontSize: '0.75rem', color: '#38bdf8' }}>
                                    {currentEmotion}
                                </span>
                                {isUserSpeaking && (
                                    <span className="gd-live-badge" style={{ background: 'rgba(16, 185, 129, 0.2)', borderColor: '#10b981', color: '#10b981' }}>
                                        SPEAKING
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Webcam View */}
                        <div style={{ width: '100%', height: '100%', minHeight: '270px', position: 'relative', background: '#020617', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Webcam
                                key={`${camRetryKey}-${selectedCameraId}`}
                                audio={false}
                                ref={webcamRef}
                                videoConstraints={
                                    selectedCameraId
                                        ? { deviceId: { exact: selectedCameraId } }
                                        : { facingMode: "user" }
                                }
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                mirrored={true}
                                onUserMedia={() => {
                                    setCameraError(false);
                                    loadCameraDevices();
                                }}
                                onUserMediaError={(err) => {
                                    console.warn('Webcam media error:', err);
                                    setCameraError(true);
                                }}
                            />

                            {cameraError && (
                                <div style={{
                                    position: 'absolute', inset: 0, background: 'rgba(11, 17, 32, 0.95)',
                                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                    padding: '1.25rem', textAlign: 'center', zIndex: 5
                                }}>
                                    <AlertCircle size={32} color="#f87171" style={{ marginBottom: '0.5rem' }} />
                                    <div style={{ fontWeight: '700', color: '#f87171', fontSize: '0.9rem', marginBottom: '0.25rem' }}>
                                        Camera Not Accessible
                                    </div>
                                    <p style={{ color: '#94a3b8', fontSize: '0.75rem', maxWidth: '260px', margin: '0 0 0.85rem 0', lineHeight: '1.3' }}>
                                        Selected camera may be busy. Choose your Laptop Camera:
                                    </p>
                                    {availableCameras.length > 0 && (
                                        <select
                                            value={selectedCameraId}
                                            onChange={(e) => {
                                                setSelectedCameraId(e.target.value);
                                                setCameraError(false);
                                            }}
                                            style={{
                                                background: '#1e293b',
                                                border: '1px solid #38bdf8',
                                                borderRadius: '8px',
                                                color: '#f8fafc',
                                                fontSize: '0.78rem',
                                                padding: '0.35rem 0.65rem',
                                                marginBottom: '0.75rem',
                                                maxWidth: '220px',
                                                outline: 'none'
                                            }}
                                        >
                                            {availableCameras.map((cam, idx) => (
                                                <option key={cam.deviceId || idx} value={cam.deviceId}>
                                                    {cam.label || `Camera ${idx + 1}`}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <button
                                        onClick={() => {
                                            setCameraError(false);
                                            setCamRetryKey(k => k + 1);
                                            loadCameraDevices();
                                        }}
                                        className="gd-category-pill active"
                                        style={{ fontSize: '0.78rem', padding: '0.35rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                                    >
                                        <RefreshCw size={14} /> Retry Camera
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Live User Subtitle Bar */}
                        <div className="gd-speech-bubble" style={{ borderLeft: isUserSpeaking ? '3px solid #10b981' : '3px solid #64748b' }}>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: '700', marginBottom: '0.2rem' }}>
                                {isUserSpeaking ? '🎤 Your Live Spoken Words:' : 'Listening to group discussion...'}
                            </div>
                            <div>{userTranscript || (isUserSpeaking ? 'Speak now into your microphone...' : 'Click "Claim the Floor" below to speak.')}</div>
                        </div>
                    </div>

                    {/* TILE 2: AI BOT - ROHAN SHARMA (Data & Analytics) */}
                    <div className={`gd-participant-tile ${activeSpeakerIndex === 0 ? 'active-speaker' : ''}`}>
                        <div className="gd-tile-overlay-top">
                            <div className="gd-name-pill">
                                <span>Rohan Sharma</span>
                                <span className="gd-role-tag">Data & Tech Analyst</span>
                            </div>
                            {activeSpeakerIndex === 0 && (
                                <div className="gd-soundwave">
                                    <div className="gd-wave-bar" />
                                    <div className="gd-wave-bar" />
                                    <div className="gd-wave-bar" />
                                    <div className="gd-wave-bar" />
                                    <div className="gd-wave-bar" />
                                </div>
                            )}
                        </div>

                        <div className="gd-avatar-stage">
                            <div className="gd-bot-avatar">📊</div>
                            <div style={{ fontWeight: '700', fontSize: '1.05rem', color: '#e2e8f0' }}>Rohan Sharma</div>
                            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Analytical & Statistical Thinker</div>
                        </div>

                        <div className="gd-speech-bubble" style={{ borderLeft: activeSpeakerIndex === 0 ? '3px solid #38bdf8' : '3px solid transparent' }}>
                            <div style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: '700', marginBottom: '0.2rem' }}>
                                {activeSpeakerIndex === 0 ? '🗣️ Speaking Now:' : 'Rohan Sharma:'}
                            </div>
                            <div>{botSpeeches[0]?.speech || 'Analyzing industry benchmarks...'}</div>
                        </div>
                    </div>

                    {/* TILE 3: AI BOT - ANANYA IYER (Challenger & Counter-Debater) */}
                    <div className={`gd-participant-tile ${activeSpeakerIndex === 1 ? 'active-speaker' : ''}`}>
                        <div className="gd-tile-overlay-top">
                            <div className="gd-name-pill">
                                <span>Ananya Iyer</span>
                                <span className="gd-role-tag" style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)' }}>
                                    Critical Challenger
                                </span>
                            </div>
                            {activeSpeakerIndex === 1 && (
                                <div className="gd-soundwave">
                                    <div className="gd-wave-bar" style={{ background: '#f87171' }} />
                                    <div className="gd-wave-bar" style={{ background: '#f87171' }} />
                                    <div className="gd-wave-bar" style={{ background: '#f87171' }} />
                                    <div className="gd-wave-bar" style={{ background: '#f87171' }} />
                                </div>
                            )}
                        </div>

                        <div className="gd-avatar-stage">
                            <div className="gd-bot-avatar">⚖️</div>
                            <div style={{ fontWeight: '700', fontSize: '1.05rem', color: '#e2e8f0' }}>Ananya Iyer</div>
                            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Challenges Status Quo & Risks</div>
                        </div>

                        <div className="gd-speech-bubble" style={{ borderLeft: activeSpeakerIndex === 1 ? '3px solid #f87171' : '3px solid transparent' }}>
                            <div style={{ fontSize: '0.75rem', color: '#f87171', fontWeight: '700', marginBottom: '0.2rem' }}>
                                {activeSpeakerIndex === 1 ? '🗣️ Speaking Now:' : 'Ananya Iyer:'}
                            </div>
                            <div>{botSpeeches[1]?.speech || 'Evaluating counter-perspectives...'}</div>
                        </div>
                    </div>

                    {/* TILE 4: AI BOT - VIKRAM MALHOTRA (Diplomatic Mediator) */}
                    <div className={`gd-participant-tile ${activeSpeakerIndex === 2 ? 'active-speaker' : ''}`}>
                        <div className="gd-tile-overlay-top">
                            <div className="gd-name-pill">
                                <span>Vikram Malhotra</span>
                                <span className="gd-role-tag" style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', borderColor: 'rgba(168, 85, 247, 0.4)' }}>
                                    Diplomatic Mediator
                                </span>
                            </div>
                            {activeSpeakerIndex === 2 && (
                                <div className="gd-soundwave">
                                    <div className="gd-wave-bar" style={{ background: '#c084fc' }} />
                                    <div className="gd-wave-bar" style={{ background: '#c084fc' }} />
                                    <div className="gd-wave-bar" style={{ background: '#c084fc' }} />
                                    <div className="gd-wave-bar" style={{ background: '#c084fc' }} />
                                </div>
                            )}
                        </div>

                        <div className="gd-avatar-stage">
                            <div className="gd-bot-avatar">🤝</div>
                            <div style={{ fontWeight: '700', fontSize: '1.05rem', color: '#e2e8f0' }}>Vikram Malhotra</div>
                            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Synthesizes Middle Ground & Consensus</div>
                        </div>

                        <div className="gd-speech-bubble" style={{ borderLeft: activeSpeakerIndex === 2 ? '3px solid #c084fc' : '3px solid transparent' }}>
                            <div style={{ fontSize: '0.75rem', color: '#c084fc', fontWeight: '700', marginBottom: '0.2rem' }}>
                                {activeSpeakerIndex === 2 ? '🗣️ Speaking Now:' : 'Vikram Malhotra:'}
                            </div>
                            <div>{botSpeeches[2]?.speech || 'Synthesizing team opinions...'}</div>
                        </div>
                    </div>
                </div>

                {/* BOTTOM CONTROL HUD (Interactive 2-Min Speaking Meter & Floor Claim) */}
                <div className="gd-control-hud">
                    {/* Time Utilization Meter (2 Minutes Slot) */}
                    <div style={{ flex: 1, minWidth: '260px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                            <span style={{ fontSize: '0.88rem', fontWeight: '700', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <Clock size={16} color="#10b981" /> Your 2-Minute Speaking Slot:
                            </span>
                            <span style={{ fontSize: '0.9rem', fontWeight: '800', color: timeUtilizationPct > 90 ? '#ef4444' : timeUtilizationPct > 70 ? '#10b981' : '#38bdf8' }}>
                                {formatTime(userSpeakingSeconds)} / 02:00 ({timeUtilizationPct}% used)
                            </span>
                        </div>
                        <div className="gd-meter-track">
                            <div className="gd-meter-fill" style={{ width: `${timeUtilizationPct}%` }} />
                        </div>
                        <div style={{ display: 'flex', gap: '1.25rem', marginTop: '0.4rem', fontSize: '0.78rem', color: '#94a3b8' }}>
                            <span>Speech Pace: <strong style={{ color: '#f8fafc' }}>{currentWPM} WPM</strong></span>
                            <span>Target: <strong style={{ color: '#10b981' }}>120–150 WPM</strong></span>
                            <span>Words Spoken: <strong style={{ color: '#f8fafc' }}>{wordCount} words</strong></span>
                        </div>
                    </div>

                    {/* Floor Claim & Control Buttons */}
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                        {!isUserSpeaking ? (
                            <button
                                onClick={handleClaimFloor}
                                className="gd-btn-speak"
                            >
                                <Mic size={20} />
                                <span>Claim the Floor / Speak Now</span>
                            </button>
                        ) : (
                            <button
                                onClick={handlePassFloor}
                                className="gd-btn-speak gd-btn-speaking-active"
                            >
                                <MicOff size={20} />
                                <span>Yield / Pass Floor ({formatTime(120 - userSpeakingSeconds)} left)</span>
                            </button>
                        )}

                        <button
                            onClick={handleConcludeDiscussion}
                            className="gd-btn-conclude"
                            style={{ background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.2)' }}
                        >
                            <span>Finish Session</span>
                            <ArrowRight size={16} />
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default GDSimulator;
