const { Server } = require('socket.io');

/**
 * Attaches Socket.IO to the HTTP server for:
 * 1) RTDS (Real-Time Data Streaming) proctoring telemetry & live admin monitor
 * 2) WebRTC peer-to-peer signaling (offer/answer/ICE + room chat & question prompts)
 */
function initSocketHub(httpServer) {
    const io = new Server(httpServer, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST']
        }
    });

    const activeProctorSessions = new Map(); // socketId -> session telemetry
    const webrtcRooms = new Map(); // roomId -> Map<socketId, { socketId, name, role }>

    const emitAdminSnapshot = () => {
        io.to('admin:proctoring').emit('admin:proctoring-snapshot', Array.from(activeProctorSessions.values()));
    };

    io.on('connection', (socket) => {
        // --- 1. RTDS Proctoring Telemetry ---
        socket.on('admin:subscribe-proctoring', () => {
            socket.join('admin:proctoring');
            socket.emit('admin:proctoring-snapshot', Array.from(activeProctorSessions.values()));
        });

        socket.on('admin:unsubscribe-proctoring', () => {
            socket.leave('admin:proctoring');
        });

        socket.on('proctor:start', (payload = {}) => {
            activeProctorSessions.set(socket.id, {
                socketId: socket.id,
                userId: payload.userId || 'anonymous',
                candidateName: payload.candidateName || 'Candidate',
                email: payload.email || '',
                integrityScore: 100,
                eyeContactScore: 100,
                tabSwitches: 0,
                faceMissingAlerts: 0,
                phoneDetections: 0,
                multiPersonAlerts: 0,
                currentEmotion: 'neutral',
                visionEngine: payload.visionEngine || 'MediaPipe',
                lastWarning: '',
                startedAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            });
            emitAdminSnapshot();
        });

        socket.on('proctor:telemetry', (telemetry = {}) => {
            const existing = activeProctorSessions.get(socket.id) || {
                socketId: socket.id,
                candidateName: telemetry.candidateName || 'Candidate',
                startedAt: new Date().toISOString()
            };
            const updated = {
                ...existing,
                ...telemetry,
                socketId: socket.id,
                updatedAt: new Date().toISOString()
            };
            activeProctorSessions.set(socket.id, updated);
            io.to('admin:proctoring').emit('admin:proctoring-update', updated);
            emitAdminSnapshot();
        });

        socket.on('proctor:end', () => {
            if (activeProctorSessions.has(socket.id)) {
                activeProctorSessions.delete(socket.id);
                emitAdminSnapshot();
            }
        });

        // --- 2. WebRTC Signaling ---
        socket.on('webrtc:join-room', ({ roomId, participantName, role } = {}) => {
            if (!roomId) return;
            const cleanRoom = String(roomId).trim();
            const channel = `webrtc:${cleanRoom}`;

            socket.join(channel);
            if (!webrtcRooms.has(cleanRoom)) {
                webrtcRooms.set(cleanRoom, new Map());
            }

            const roomPeers = webrtcRooms.get(cleanRoom);
            const existingPeers = Array.from(roomPeers.values()).filter((p) => p.socketId !== socket.id);

            roomPeers.set(socket.id, {
                socketId: socket.id,
                name: participantName || 'Participant',
                role: role || 'candidate'
            });

            socket.emit('webrtc:room-peers', { roomId: cleanRoom, peers: existingPeers });
            socket.to(channel).emit('webrtc:peer-joined', {
                socketId: socket.id,
                name: participantName || 'Participant',
                role: role || 'candidate'
            });
        });

        socket.on('webrtc:offer', ({ to, offer, senderName } = {}) => {
            if (!to || !offer) return;
            io.to(to).emit('webrtc:offer', {
                from: socket.id,
                offer,
                senderName: senderName || 'Peer'
            });
        });

        socket.on('webrtc:answer', ({ to, answer } = {}) => {
            if (!to || !answer) return;
            io.to(to).emit('webrtc:answer', {
                from: socket.id,
                answer
            });
        });

        socket.on('webrtc:ice-candidate', ({ to, candidate } = {}) => {
            if (!to || !candidate) return;
            io.to(to).emit('webrtc:ice-candidate', {
                from: socket.id,
                candidate
            });
        });

        socket.on('webrtc:chat', ({ roomId, sender, text } = {}) => {
            if (!roomId || !text) return;
            io.to(`webrtc:${String(roomId).trim()}`).emit('webrtc:chat', {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                sender: sender || 'Participant',
                text: String(text),
                timestamp: new Date().toISOString()
            });
        });

        socket.on('webrtc:prompt-question', ({ roomId, question, sender } = {}) => {
            if (!roomId || !question) return;
            io.to(`webrtc:${String(roomId).trim()}`).emit('webrtc:prompt-question', {
                question: String(question),
                sender: sender || 'Interviewer',
                timestamp: new Date().toISOString()
            });
        });

        const leaveWebrtcRooms = () => {
            for (const [roomId, peers] of webrtcRooms.entries()) {
                if (peers.has(socket.id)) {
                    peers.delete(socket.id);
                    socket.to(`webrtc:${roomId}`).emit('webrtc:peer-left', { socketId: socket.id });
                    socket.leave(`webrtc:${roomId}`);
                    if (peers.size === 0) {
                        webrtcRooms.delete(roomId);
                    }
                }
            }
        };

        socket.on('webrtc:leave-room', leaveWebrtcRooms);

        socket.on('disconnect', () => {
            if (activeProctorSessions.has(socket.id)) {
                activeProctorSessions.delete(socket.id);
                emitAdminSnapshot();
            }
            leaveWebrtcRooms();
        });
    });

    return io;
}

module.exports = { initSocketHub };
