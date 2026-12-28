import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { FilesetResolver, FaceLandmarker, ObjectDetector } from '@mediapipe/tasks-vision';
import { API_BASE_URL, apiUrl, authHeaders } from '../config/api';

const FACE_LANDMARKER_MODEL =
    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const OBJECT_DETECTOR_MODEL =
    'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite';

/**
 * Browser MediaPipe (FaceLandmarker + ObjectDetector) + optional Python YOLOv8
 * + RTDS Socket.IO telemetry streamer.
 */
export function useVisionProctoring({
    enabled,
    webcamRef,
    tabSwitches,
    faceMissingAlerts,
    currentEmotion,
    onProctorAlert
}) {
    const [visionEngine, setVisionEngine] = useState('Initializing Vision...');
    const [eyeContactScore, setEyeContactScore] = useState(100);
    const [phoneDetections, setPhoneDetections] = useState(0);
    const [multiPersonAlerts, setMultiPersonAlerts] = useState(0);
    const [detectedLabels, setDetectedLabels] = useState([]);
    const [rtdsConnected, setRtdsConnected] = useState(false);

    const faceLandmarkerRef = useRef(null);
    const objectDetectorRef = useRef(null);
    const socketRef = useRef(null);
    const canvasRef = useRef(null);
    const lastAlertTimesRef = useRef({ phone: 0, multiPerson: 0 });
    const eyeContactSamplesRef = useRef([]);
    const pythonYoloAvailableRef = useRef(true);

    // 1. Initialize RTDS Socket.IO stream
    useEffect(() => {
        if (!enabled) return undefined;

        const user = JSON.parse(localStorage.getItem('user') || 'null');
        const socket = io(API_BASE_URL || undefined, {
            transports: ['websocket', 'polling']
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            setRtdsConnected(true);
            socket.emit('proctor:start', {
                userId: user?.id || user?._id || 'anonymous',
                candidateName: user?.name || 'Candidate',
                email: user?.email || '',
                visionEngine
            });
        });

        socket.on('disconnect', () => {
            setRtdsConnected(false);
        });

        return () => {
            socket.emit('proctor:end');
            socket.disconnect();
            socketRef.current = null;
            setRtdsConnected(false);
        };
    }, [enabled]);

    // 2. Initialize MediaPipe Tasks Vision (WASM + FaceLandmarker + ObjectDetector)
    useEffect(() => {
        if (!enabled) return undefined;
        let cancelled = false;

        async function initMediaPipe() {
            try {
                const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
                if (cancelled) return;

                const [faceLandmarker, objectDetector] = await Promise.all([
                    FaceLandmarker.createFromOptions(vision, {
                        baseOptions: { modelAssetPath: FACE_LANDMARKER_MODEL },
                        runningMode: 'VIDEO',
                        numFaces: 2
                    }),
                    ObjectDetector.createFromOptions(vision, {
                        baseOptions: { modelAssetPath: OBJECT_DETECTOR_MODEL },
                        runningMode: 'VIDEO',
                        scoreThreshold: 0.42,
                        maxResults: 5
                    })
                ]);

                if (cancelled) {
                    faceLandmarker.close();
                    objectDetector.close();
                    return;
                }

                faceLandmarkerRef.current = faceLandmarker;
                objectDetectorRef.current = objectDetector;
                setVisionEngine('MediaPipe + CV');
            } catch (err) {
                console.warn('MediaPipe browser model init fallback:', err.message);
                if (!cancelled) {
                    setVisionEngine('FaceAPI CV');
                }
            }
        }

        initMediaPipe();

        return () => {
            cancelled = true;
            try { faceLandmarkerRef.current?.close(); } catch (_) {}
            try { objectDetectorRef.current?.close(); } catch (_) {}
            faceLandmarkerRef.current = null;
            objectDetectorRef.current = null;
        };
    }, [enabled]);

    // 3. Periodic Vision Loop (MediaPipe FaceLandmarker + ObjectDetector + optional Python YOLOv8)
    useEffect(() => {
        if (!enabled) return undefined;

        let tickCount = 0;
        const interval = setInterval(async () => {
            const video = webcamRef.current?.video;
            if (!video || video.readyState < 2 || video.videoWidth === 0) return;

            tickCount += 1;
            const nowMs = performance.now();
            const labels = new Set();
            let frameEyeScore = null;
            let foundPhone = false;
            let faceCount = 0;
            let objPersonCount = 0;

            // A. MediaPipe FaceLandmarker (Eye-contact & face count)
            if (faceLandmarkerRef.current) {
                try {
                    const faceRes = faceLandmarkerRef.current.detectForVideo(video, nowMs);
                    const faces = faceRes?.faceLandmarks || [];
                    faceCount = faces.length;
                    if (faces.length > 0) {
                        const lm = faces[0];
                        const noseX = lm[1]?.x ?? 0.5;
                        const leftX = lm[234]?.x ?? 0.2;
                        const rightX = lm[454]?.x ?? 0.8;
                        const span = Math.max(0.001, Math.abs(rightX - leftX));
                        const centerRatio = (noseX - Math.min(leftX, rightX)) / span;
                        const yawDev = Math.abs(centerRatio - 0.5) * 2.0;
                        frameEyeScore = Math.round(Math.max(20, Math.min(100, 100 - yawDev * 75)));
                    } else {
                        frameEyeScore = 40;
                    }
                } catch (_) {}
            }

            // B. MediaPipe ObjectDetector (Phone & Multiple Person detection)
            if (objectDetectorRef.current) {
                try {
                    const objRes = objectDetectorRef.current.detectForVideo(video, nowMs);
                    for (const det of objRes?.detections || []) {
                        const cat = det.categories?.[0];
                        const label = (cat?.categoryName || '').toLowerCase();
                        if (!label) continue;
                        if (label === 'person') {
                            objPersonCount += 1;
                            labels.add('person');
                        } else if (label === 'cell phone') {
                            foundPhone = true;
                            labels.add('cell phone');
                        } else if (label === 'book' || label === 'laptop') {
                            labels.add(label);
                        }
                    }
                } catch (_) {}
            }

            let personCount = Math.max(faceCount, objPersonCount);

            // C. Optional Python YOLOv8 bridge every ~6 seconds (if Python ai_engine is up)
            if (tickCount % 3 === 0 && pythonYoloAvailableRef.current) {
                try {
                    if (!canvasRef.current) {
                        canvasRef.current = document.createElement('canvas');
                    }
                    const canvas = canvasRef.current;
                    canvas.width = 320;
                    canvas.height = 240;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(video, 0, 0, 320, 240);
                    const imageBase64 = canvas.toDataURL('image/jpeg', 0.65);

                    const res = await axios.post(
                        apiUrl('/api/ai/proctor-frame'),
                        { imageBase64 },
                        { headers: authHeaders(), timeout: 2500 }
                    );
                    if (res.data?.available) {
                        setVisionEngine(res.data.engine || 'YOLOv8 + MediaPipe');
                        if (res.data.phoneDetected) {
                            foundPhone = true;
                            labels.add('cell phone (YOLO)');
                        }
                        if (res.data.multiPersonDetected) {
                            personCount = Math.max(personCount, res.data.personsCount || 2);
                        }
                        if (typeof res.data.eyeContactScore === 'number' && frameEyeScore === null) {
                            frameEyeScore = Math.round(res.data.eyeContactScore);
                        }
                    } else {
                        pythonYoloAvailableRef.current = false;
                    }
                } catch (_) {
                    pythonYoloAvailableRef.current = false;
                }
            }

            if (frameEyeScore !== null) {
                eyeContactSamplesRef.current.push(frameEyeScore);
                if (eyeContactSamplesRef.current.length > 20) {
                    eyeContactSamplesRef.current.shift();
                }
                const avgEye = Math.round(
                    eyeContactSamplesRef.current.reduce((a, b) => a + b, 0) / eyeContactSamplesRef.current.length
                );
                setEyeContactScore(avgEye);
            }

            setDetectedLabels(Array.from(labels));

            const now = Date.now();
            if (foundPhone && now - lastAlertTimesRef.current.phone > 8000) {
                lastAlertTimesRef.current.phone = now;
                setPhoneDetections((prev) => prev + 1);
                onProctorAlert?.('📱 Mobile phone detected in camera frame!', 'phone');
            }
            if (personCount > 1 && now - lastAlertTimesRef.current.multiPerson > 8000) {
                lastAlertTimesRef.current.multiPerson = now;
                setMultiPersonAlerts((prev) => prev + 1);
                onProctorAlert?.('👥 Multiple people detected in camera frame!', 'multiPerson');
            }
        }, 2000);

        return () => clearInterval(interval);
    }, [enabled, webcamRef, onProctorAlert]);

    const integrityScore = Math.max(
        0,
        100 - tabSwitches * 10 - faceMissingAlerts * 5 - phoneDetections * 15 - multiPersonAlerts * 15
    );

    // 4. Stream live RTDS telemetry over Socket.IO
    useEffect(() => {
        if (!enabled || !socketRef.current?.connected) return;
        const user = JSON.parse(localStorage.getItem('user') || 'null');
        socketRef.current.emit('proctor:telemetry', {
            userId: user?.id || user?._id || 'anonymous',
            candidateName: user?.name || 'Candidate',
            email: user?.email || '',
            integrityScore,
            eyeContactScore,
            tabSwitches,
            faceMissingAlerts,
            phoneDetections,
            multiPersonAlerts,
            currentEmotion: currentEmotion || 'neutral',
            visionEngine,
            detectedLabels
        });
    }, [
        enabled,
        integrityScore,
        eyeContactScore,
        tabSwitches,
        faceMissingAlerts,
        phoneDetections,
        multiPersonAlerts,
        currentEmotion,
        visionEngine,
        detectedLabels
    ]);

    return {
        visionEngine,
        eyeContactScore,
        phoneDetections,
        multiPersonAlerts,
        detectedLabels,
        integrityScore,
        rtdsConnected
    };
}
