import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
    Video, VideoOff, Mic, MicOff, PhoneOff, Copy, Check, ArrowLeft,
    Send, MessageSquare, Sparkles, Eye, ShieldCheck, Radio, Users
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { useVisionProctoring } from '../hooks/useVisionProctoring';
import { pickPreferredSystemCamera, isPhoneOrVirtualCamera } from '../utils/cameraPicker';
import { API_BASE_URL } from '../config/api';
import './LiveWebRTCInterview.css';

const RTC_CONFIG = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ]
};

const QUICK_AI_PROMPTS = [
    'Walk me through the architecture of the most challenging project on your resume.',
    'How would you optimize a slow database query under heavy concurrent traffic?',
    'Explain a conflict you resolved in a team project using the STAR method.',
    'Design a scalable real-time notification system using WebSockets.'
];

function generateRoomCode() {
    return `AI-${Math.floor(1000 + Math.random() * 9000)}`;
}

function LiveWebRTCInterview() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    const [roomId, setRoomId] = useState(() => searchParams.get('room') || generateRoomCode());
    const [role, setRole] = useState('candidate'); // 'candidate' | 'interviewer'
    const [joined, setJoined] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState('Not Connected');
    const [remotePeerName, setRemotePeerName] = useState('');
    const [micOn, setMicOn] = useState(true);
    const [camOn, setCamOn] = useState(true);
    const [copied, setCopied] = useState(false);

    const [chatMessages, setChatMessages] = useState([]);
    const [chatInput, setChatInput] = useState('');
    const [activePrompt, setActivePrompt] = useState('');
    const [customPrompt, setCustomPrompt] = useState('');
    const [mediaError, setMediaError] = useState('');
    const [availableCameras, setAvailableCameras] = useState([]);
    const [selectedCameraId, setSelectedCameraId] = useState('');

    const localVideoRef = useRef(null);
    const remoteVideoRef = useRef(null);
    const localStreamRef = useRef(null);
    const peerConnectionsRef = useRef(new Map());
    const socketRef = useRef(null);

    const webcamWrapperRef = useRef({ video: null });
    useEffect(() => {
        webcamWrapperRef.current = { video: localVideoRef.current };
    });

    const handleVisionAlert = useCallback((msg) => {
        setChatMessages((prev) => [
            ...prev,
            {
                id: `proctor-${Date.now()}`,
                sender: 'RTDS Vision Guard',
                text: msg,
                timestamp: new Date().toISOString()
            }
        ]);
    }, []);

    const {
        visionEngine,
        eyeContactScore,
        integrityScore,
        rtdsConnected
    } = useVisionProctoring({
        enabled: joined && camOn,
        webcamRef: webcamWrapperRef,
        tabSwitches: 0,
        faceMissingAlerts: 0,
        currentEmotion: 'neutral',
        onProctorAlert: handleVisionAlert
    });

    const cleanupMediaAndConnections = useCallback(() => {
        for (const pc of peerConnectionsRef.current.values()) {
            try { pc.close(); } catch (_) {}
        }
        peerConnectionsRef.current.clear();

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((t) => t.stop());
            localStreamRef.current = null;
        }
        if (localVideoRef.current) localVideoRef.current.srcObject = null;
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
        if (socketRef.current) {
            socketRef.current.emit('webrtc:leave-room');
            socketRef.current.disconnect();
            socketRef.current = null;
        }
        setJoined(false);
        setRemotePeerName('');
        setConnectionStatus('Not Connected');
    }, []);

    useEffect(() => {
        const loadInitialCameras = async () => {
            try {
                if (!navigator.mediaDevices?.enumerateDevices) return;
                const devices = await navigator.mediaDevices.enumerateDevices();
                const videoInputs = devices.filter((d) => d.kind === 'videoinput');
                setAvailableCameras(videoInputs);
                const preferred = pickPreferredSystemCamera(videoInputs);
                if (preferred?.deviceId) {
                    setSelectedCameraId(preferred.deviceId);
                }
            } catch (err) {
                console.warn('Could not enumerate cameras:', err);
            }
        };
        loadInitialCameras();
        return () => cleanupMediaAndConnections();
    }, [cleanupMediaAndConnections]);

    const createPeerConnection = (peerSocketId, peerName, socket) => {
        if (peerConnectionsRef.current.has(peerSocketId)) {
            return peerConnectionsRef.current.get(peerSocketId);
        }

        const pc = new RTCPeerConnection(RTC_CONFIG);
        peerConnectionsRef.current.set(peerSocketId, pc);

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track) => {
                pc.addTrack(track, localStreamRef.current);
            });
        }

        pc.ontrack = (event) => {
            if (remoteVideoRef.current && event.streams?.[0]) {
                remoteVideoRef.current.srcObject = event.streams[0];
                setRemotePeerName(peerName || 'Remote Participant');
                setConnectionStatus('Peer Connected (P2P)');
            }
        };

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit('webrtc:ice-candidate', {
                    to: peerSocketId,
                    candidate: event.candidate
                });
            }
        };

        pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'connected') {
                setConnectionStatus('Peer Connected (P2P)');
            } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
                setConnectionStatus('Waiting for Peer...');
            }
        };

        return pc;
    };

    const acquireSystemCameraStream = async (preferredDeviceId = '') => {
        let stream = await navigator.mediaDevices.getUserMedia({
            video: preferredDeviceId ? { deviceId: { exact: preferredDeviceId } } : true,
            audio: true
        });

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setAvailableCameras(videoInputs);

        if (!preferredDeviceId && videoInputs.length > 0) {
            const preferredCam = pickPreferredSystemCamera(videoInputs);
            const activeTrack = stream.getVideoTracks()[0];
            const activeLabel = activeTrack?.label || '';
            const activeDeviceId = activeTrack?.getSettings?.().deviceId;

            if (preferredCam && (isPhoneOrVirtualCamera(activeLabel) || (activeDeviceId && preferredCam.deviceId !== activeDeviceId))) {
                stream.getTracks().forEach((t) => t.stop());
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { deviceId: { exact: preferredCam.deviceId } },
                    audio: true
                });
                setSelectedCameraId(preferredCam.deviceId);
            } else if (activeDeviceId) {
                setSelectedCameraId(activeDeviceId);
            }
        }
        return stream;
    };

    const handleSwitchCamera = async (nextDeviceId) => {
        setSelectedCameraId(nextDeviceId);
        if (!joined || !localStreamRef.current) return;

        try {
            const newCamStream = await navigator.mediaDevices.getUserMedia({
                video: { deviceId: { exact: nextDeviceId } },
                audio: false
            });
            const newVideoTrack = newCamStream.getVideoTracks()[0];
            if (!newVideoTrack) return;

            newVideoTrack.enabled = camOn;
            const oldVideoTracks = localStreamRef.current.getVideoTracks();
            oldVideoTracks.forEach((t) => {
                localStreamRef.current.removeTrack(t);
                t.stop();
            });
            localStreamRef.current.addTrack(newVideoTrack);

            if (localVideoRef.current) {
                localVideoRef.current.srcObject = localStreamRef.current;
            }

            for (const pc of peerConnectionsRef.current.values()) {
                const videoSender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
                if (videoSender) {
                    await videoSender.replaceTrack(newVideoTrack);
                }
            }
        } catch (err) {
            console.error('Failed to switch camera:', err);
        }
    };

    const handleJoinRoom = async () => {
        const cleanRoom = roomId.trim();
        if (!cleanRoom) return;
        setMediaError('');

        try {
            const stream = await acquireSystemCameraStream(selectedCameraId);
            localStreamRef.current = stream;
            setJoined(true);
            setConnectionStatus('Waiting for Peer...');

            setTimeout(() => {
                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = stream;
                }
            }, 50);

            const socket = io(API_BASE_URL || undefined, { transports: ['websocket', 'polling'] });
            socketRef.current = socket;

            socket.on('connect', () => {
                socket.emit('webrtc:join-room', {
                    roomId: cleanRoom,
                    participantName: user?.name || (role === 'interviewer' ? 'Interviewer' : 'Candidate'),
                    role
                });
            });

            socket.on('webrtc:room-peers', async ({ peers }) => {
                for (const peer of peers || []) {
                    const pc = createPeerConnection(peer.socketId, peer.name, socket);
                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);
                    socket.emit('webrtc:offer', {
                        to: peer.socketId,
                        offer,
                        senderName: user?.name || 'Participant'
                    });
                }
            });

            socket.on('webrtc:peer-joined', ({ socketId, name }) => {
                setRemotePeerName(name || 'Participant');
                setConnectionStatus('Connecting Peer...');
                createPeerConnection(socketId, name, socket);
            });

            socket.on('webrtc:offer', async ({ from, offer, senderName }) => {
                setRemotePeerName(senderName || 'Participant');
                const pc = createPeerConnection(from, senderName, socket);
                await pc.setRemoteDescription(new RTCSessionDescription(offer));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.emit('webrtc:answer', { to: from, answer });
            });

            socket.on('webrtc:answer', async ({ from, answer }) => {
                const pc = peerConnectionsRef.current.get(from);
                if (pc) {
                    await pc.setRemoteDescription(new RTCSessionDescription(answer));
                }
            });

            socket.on('webrtc:ice-candidate', async ({ from, candidate }) => {
                const pc = peerConnectionsRef.current.get(from);
                if (pc && candidate) {
                    try {
                        await pc.addIceCandidate(new RTCIceCandidate(candidate));
                    } catch (iceErr) {
                        console.warn('ICE candidate error:', iceErr);
                    }
                }
            });

            socket.on('webrtc:peer-left', ({ socketId }) => {
                const pc = peerConnectionsRef.current.get(socketId);
                if (pc) {
                    try { pc.close(); } catch (_) {}
                    peerConnectionsRef.current.delete(socketId);
                }
                if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
                setRemotePeerName('');
                setConnectionStatus('Peer Left — Waiting...');
            });

            socket.on('webrtc:chat', (msg) => {
                setChatMessages((prev) => [...prev, msg]);
            });

            socket.on('webrtc:prompt-question', ({ question }) => {
                setActivePrompt(question);
            });
        } catch (err) {
            console.error('WebRTC join error:', err);
            setMediaError('Camera/Microphone access is required for Live WebRTC Video Interview.');
        }
    };

    const toggleMic = () => {
        if (!localStreamRef.current) return;
        const next = !micOn;
        localStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = next; });
        setMicOn(next);
    };

    const toggleCam = () => {
        if (!localStreamRef.current) return;
        const next = !camOn;
        localStreamRef.current.getVideoTracks().forEach((t) => { t.enabled = next; });
        setCamOn(next);
    };

    const handleCopyInvite = () => {
        const link = `${window.location.origin}/live-interview?room=${encodeURIComponent(roomId.trim())}`;
        navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleSendChat = (e) => {
        e.preventDefault();
        if (!chatInput.trim() || !socketRef.current) return;
        socketRef.current.emit('webrtc:chat', {
            roomId,
            sender: user?.name || role,
            text: chatInput.trim()
        });
        setChatInput('');
    };

    const handlePushQuestion = (questionText) => {
        if (!questionText.trim() || !socketRef.current) return;
        socketRef.current.emit('webrtc:prompt-question', {
            roomId,
            question: questionText.trim(),
            sender: user?.name || 'Interviewer'
        });
        setCustomPrompt('');
    };

    return (
        <div className="webrtc-shell">
            <AnimatedBackground />
            <header className="dash-header glass-header">
                <div className="dash-brand">
                    <Video size={20} color="#38bdf8" />
                    Live WebRTC Interview Room
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <ThemeToggleButton />
                    <button onClick={() => navigate('/dashboard')} className="dash-logout-btn">
                        <ArrowLeft size={16} /> Back to Dashboard
                    </button>
                </div>
            </header>

            <main className="webrtc-main">
                {!joined ? (
                    <div className="glass-panel webrtc-lobby-card">
                        <div className="webrtc-badge">
                            <Radio size={14} /> Peer-to-Peer WebRTC + MediaPipe Vision + RTDS
                        </div>
                        <h1 className="webrtc-title">Start or Join a Live Video Interview</h1>
                        <p className="webrtc-sub">
                            Connect 1-on-1 with a mentor, peer, or recruiter via WebRTC with live Socket.IO chat, AI question prompts, and MediaPipe eye-contact tracking.
                        </p>

                        {mediaError && <div className="webrtc-error">{mediaError}</div>}

                        <div className="webrtc-lobby-form">
                            <div className="webrtc-field">
                                <label htmlFor="webrtcRoomId">Room Code</label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        id="webrtcRoomId"
                                        type="text"
                                        value={roomId}
                                        onChange={(e) => setRoomId(e.target.value)}
                                        className="webrtc-input"
                                        placeholder="Enter Room ID"
                                    />
                                    <button type="button" className="webrtc-secondary-btn" onClick={handleCopyInvite}>
                                        {copied ? <Check size={15} /> : <Copy size={15} />}
                                        {copied ? 'Copied' : 'Invite Link'}
                                    </button>
                                </div>
                            </div>

                            <div className="webrtc-field">
                                <label htmlFor="webrtcRole">Your Role in Room</label>
                                <select
                                    id="webrtcRole"
                                    value={role}
                                    onChange={(e) => setRole(e.target.value)}
                                    className="webrtc-input"
                                >
                                    <option value="candidate">Candidate</option>
                                    <option value="interviewer">Interviewer / Mentor</option>
                                </select>
                            </div>

                            {availableCameras.length > 0 && (
                                <div className="webrtc-field">
                                    <label htmlFor="webrtcCameraSelect">System Camera</label>
                                    <select
                                        id="webrtcCameraSelect"
                                        value={selectedCameraId}
                                        onChange={(e) => setSelectedCameraId(e.target.value)}
                                        className="webrtc-input"
                                    >
                                        {availableCameras.map((cam, idx) => (
                                            <option key={cam.deviceId || idx} value={cam.deviceId}>
                                                {cam.label || `Camera ${idx + 1}`}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <button type="button" className="dash-btn-primary webrtc-join-btn" onClick={handleJoinRoom}>
                                <Video size={18} /> Join Live WebRTC Room
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="webrtc-room-layout">
                        <div className="webrtc-stage-col">
                            {/* Top Status Strip */}
                            <div className="glass-panel webrtc-status-bar">
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                    <span className="webrtc-pill">Room: <strong>{roomId}</strong></span>
                                    <span className="webrtc-pill">{connectionStatus}</span>
                                    <span className="webrtc-pill" title={`Engine: ${visionEngine}`}>
                                        <Eye size={13} /> Eye Contact: {eyeContactScore}%
                                    </span>
                                    <span className="webrtc-pill">
                                        <ShieldCheck size={13} /> {rtdsConnected ? 'RTDS Live' : 'RTDS'} ({integrityScore}%)
                                    </span>
                                </div>
                                <button type="button" className="webrtc-secondary-btn" onClick={handleCopyInvite}>
                                    {copied ? <Check size={14} /> : <Copy size={14} />}
                                    {copied ? 'Link Copied' : 'Copy Invite'}
                                </button>
                            </div>

                            {/* Active AI Question Prompt Banner */}
                            {activePrompt && (
                                <div className="glass-panel webrtc-prompt-banner">
                                    <Sparkles size={17} color="#a855f7" style={{ flexShrink: 0 }} />
                                    <div>
                                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#a855f7', textTransform: 'uppercase' }}>
                                            Live Interview Question
                                        </div>
                                        <div style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--text-h)' }}>
                                            {activePrompt}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Video Tiles */}
                            <div className="webrtc-videos-grid">
                                <div className="glass-panel webrtc-video-tile">
                                    <video ref={localVideoRef} autoPlay muted playsInline className="webrtc-video-el mirrored" />
                                    {availableCameras.length > 1 && (
                                        <div style={{ position: 'absolute', top: '10px', left: '10px', zIndex: 4 }}>
                                            <select
                                                value={selectedCameraId}
                                                onChange={(e) => handleSwitchCamera(e.target.value)}
                                                style={{
                                                    background: 'rgba(15, 23, 42, 0.88)',
                                                    border: '1px solid rgba(56, 189, 248, 0.5)',
                                                    borderRadius: '8px',
                                                    color: '#38bdf8',
                                                    fontSize: '0.72rem',
                                                    fontWeight: '600',
                                                    padding: '3px 8px',
                                                    outline: 'none',
                                                    cursor: 'pointer'
                                                }}
                                                title="Switch System Camera"
                                            >
                                                {availableCameras.map((cam, idx) => (
                                                    <option key={cam.deviceId || idx} value={cam.deviceId} style={{ background: '#0f172a', color: '#f8fafc' }}>
                                                        📷 {cam.label || `Camera ${idx + 1}`}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                    <div className="webrtc-tile-label">
                                        You ({user?.name || role}) • {camOn ? 'Cam On' : 'Cam Off'}
                                    </div>
                                </div>

                                <div className="glass-panel webrtc-video-tile">
                                    <video ref={remoteVideoRef} autoPlay playsInline className="webrtc-video-el" />
                                    {!remotePeerName && (
                                        <div className="webrtc-waiting-overlay">
                                            <Users size={36} opacity={0.45} />
                                            <p>Share room code <strong>{roomId}</strong> to connect peer video</p>
                                        </div>
                                    )}
                                    {remotePeerName && (
                                        <div className="webrtc-tile-label">{remotePeerName} (Peer)</div>
                                    )}
                                </div>
                            </div>

                            {/* Controls */}
                            <div className="webrtc-controls-row">
                                <button type="button" className={`webrtc-ctrl-btn ${!micOn ? 'off' : ''}`} onClick={toggleMic}>
                                    {micOn ? <Mic size={18} /> : <MicOff size={18} />}
                                    {micOn ? 'Mute Mic' : 'Unmute Mic'}
                                </button>
                                <button type="button" className={`webrtc-ctrl-btn ${!camOn ? 'off' : ''}`} onClick={toggleCam}>
                                    {camOn ? <Video size={18} /> : <VideoOff size={18} />}
                                    {camOn ? 'Camera Off' : 'Camera On'}
                                </button>
                                <button type="button" className="webrtc-ctrl-btn leave" onClick={cleanupMediaAndConnections}>
                                    <PhoneOff size={18} /> Leave Room
                                </button>
                            </div>
                        </div>

                        {/* Sidebar: Chat + Question Prompter */}
                        <div className="glass-panel webrtc-sidebar">
                            <div className="webrtc-side-section">
                                <h3 className="webrtc-side-title"><Sparkles size={16} color="#a855f7" /> Push AI Question</h3>
                                <div className="webrtc-quick-prompts">
                                    {QUICK_AI_PROMPTS.map((q, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            className="webrtc-prompt-chip"
                                            onClick={() => handlePushQuestion(q)}
                                        >
                                            {q}
                                        </button>
                                    ))}
                                </div>
                                <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.6rem' }}>
                                    <input
                                        type="text"
                                        className="webrtc-input"
                                        placeholder="Send custom question..."
                                        value={customPrompt}
                                        onChange={(e) => setCustomPrompt(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        className="webrtc-secondary-btn"
                                        onClick={() => handlePushQuestion(customPrompt)}
                                    >
                                        Push
                                    </button>
                                </div>
                            </div>

                            <div className="webrtc-chat-section">
                                <h3 className="webrtc-side-title"><MessageSquare size={16} color="#38bdf8" /> Live Room Chat</h3>
                                <div className="webrtc-chat-log">
                                    {chatMessages.length === 0 ? (
                                        <p className="webrtc-chat-empty">Messages &amp; live vision alerts appear here.</p>
                                    ) : (
                                        chatMessages.map((m) => (
                                            <div key={m.id} className="webrtc-chat-item">
                                                <strong>{m.sender}:</strong> <span>{m.text}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                                <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.45rem' }}>
                                    <input
                                        type="text"
                                        className="webrtc-input"
                                        placeholder="Type message..."
                                        value={chatInput}
                                        onChange={(e) => setChatInput(e.target.value)}
                                    />
                                    <button type="submit" className="webrtc-secondary-btn">
                                        <Send size={14} />
                                    </button>
                                </form>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

export default LiveWebRTCInterview;
