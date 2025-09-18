// Complete AI Detection Module - Production Ready
// Implements: Focus Detection, Face Detection, Object Detection

// Configuration
const CONFIG = {
    FACE_DETECTION_INTERVAL: 200,      // 5 FPS
    OBJECT_DETECTION_INTERVAL: 1000,   // 1 FPS
    FACE_ABSENT_THRESHOLD: 10000,      // 10 seconds
    FOCUS_LOST_THRESHOLD: 5000,        // 5 seconds
    OBJECT_CONFIDENCE_THRESHOLD: 0.6,
    SUSPICIOUS_OBJECTS: [
        'cell phone', 'phone', 'book', 'laptop', 'tablet',
        'paper', 'notebook', 'calculator', 'computer', 'monitor',
        'mouse', 'keyboard', 'remote'
    ],
    EVENT_TYPES: {
        FACE_ABSENT: 'face_absent',
        MULTIPLE_FACES: 'multiple_faces',
        FOCUS_LOST: 'focus_lost',
        OBJECT_DETECTED: 'object_detected'
    },
    SEVERITY_LEVELS: {
        LOW: 'low',
        MEDIUM: 'medium',
        HIGH: 'high',
        CRITICAL: 'critical'
    }
};

class AIDetection {
    constructor() {
        this.objectModel = null;
        this.faceModel = null;
        this.faceMesh = null;
        this.isLoaded = false;
        this.isDetecting = false;

        // Detection state tracking
        this.lastFaceDetection = Date.now();
        this.faceAbsentStartTime = null;
        this.focusLostStartTime = null;
        this.lastEventTime = {};

        // History for accurate detection
        this.faceHistory = [];
        this.focusHistory = [];

        // Performance tracking
        this.lastObjectDetection = 0;
        this.lastFaceDetectionTime = 0;

        // Canvas for processing
        this.canvas = null;
        this.ctx = null;

        // Stats
        this.stats = {
            totalDetections: 0,
            faceDetections: 0,
            objectDetections: 0,
            focusEvents: 0,
            multipleFaceEvents: 0
        };

        // Callbacks
        this.onEvent = null;
        this.onStatusUpdate = null;
    }

    // Initialize AI models
    async initialize() {
        try {
            console.log('🔄 Loading AI models for CV detection...');
            this.updateLoadingProgress(10);

            // Initialize TensorFlow.js if available
            if (typeof tf !== 'undefined') {
                await tf.ready();
                console.log('✅ TensorFlow.js loaded');
            }
            this.updateLoadingProgress(20);

            // Create processing canvas
            this.canvas = document.createElement('canvas');
            this.ctx = this.canvas.getContext('2d');
            this.updateLoadingProgress(30);

            // Load models in parallel
            const modelPromises = [];

            // Load COCO-SSD for object detection
            if (typeof cocoSsd !== 'undefined') {
                modelPromises.push(
                    cocoSsd.load({ base: 'lite_mobilenet_v2' })
                        .then(model => { this.objectModel = model; console.log('✅ COCO-SSD loaded'); })
                        .catch(err => console.warn('⚠️ COCO-SSD failed:', err))
                );
            }

            // Load BlazeFace for face detection
            if (typeof blazeface !== 'undefined') {
                modelPromises.push(
                    blazeface.load()
                        .then(model => { this.faceModel = model; console.log('✅ BlazeFace loaded'); })
                        .catch(err => console.warn('⚠️ BlazeFace failed:', err))
                );
            }

            // Load FaceMesh for detailed face analysis
            if (typeof faceLandmarksDetection !== 'undefined') {
                modelPromises.push(
                    faceLandmarksDetection.load(
                        faceLandmarksDetection.SupportedPackages.mediapipeFacemesh,
                        {
                            maxFaces: 3,
                            refineLandmarks: true,
                            minDetectionConfidence: 0.7,
                            minTrackingConfidence: 0.7
                        }
                    ).then(model => { this.faceMesh = model; console.log('✅ FaceMesh loaded'); })
                        .catch(err => console.warn('⚠️ FaceMesh failed:', err))
                );
            }

            // Wait for all models to load
            await Promise.all(modelPromises);
            this.updateLoadingProgress(100);

            this.isLoaded = true;
            console.log('✅ All available CV models loaded successfully');

            if (this.onStatusUpdate) {
                this.onStatusUpdate('CV Ready');
            }

        } catch (error) {
            console.error(`❌ Error loading CV models: ${error.message}`);
            throw error;
        }
    }

    // Update loading progress
    updateLoadingProgress(progress) {
        const loadingBar = document.getElementById('loadingBar');
        if (loadingBar) {
            loadingBar.style.width = `${progress}%`;
        }
    }

    // Start detection
    startDetection(videoElement, canvasElement) {
        if (!this.isLoaded) {
            throw new Error('CV models not loaded');
        }

        this.videoElement = videoElement;
        this.canvasElement = canvasElement;
        this.ctx = canvasElement.getContext('2d');
        this.isDetecting = true;

        // Set canvas dimensions
        this.canvasElement.width = this.videoElement.videoWidth || 640;
        this.canvasElement.height = this.videoElement.videoHeight || 480;

        // Initialize status
        this.updateFaceStatus('Initializing CV...', false);
        this.updateFocusStatus('Initializing...', false);
        this.updateEyeStatus(false, 0.5, 0.25);

        // Start detection loops
        this.detectObjects();
        this.detectFaces();

        Utils.log('CV detection started', 'info');
    }

    // Stop detection
    stopDetection() {
        this.isDetecting = false;
        Utils.log('CV detection stopped', 'info');
    }

    // Object detection loop
    async detectObjects() {
        if (!this.isDetecting) return;

        const now = Date.now();

        if (now - this.lastObjectDetection < CONFIG.OBJECT_DETECTION_INTERVAL) {
            setTimeout(() => this.detectObjects(), 500);
            return;
        }

        try {
            const predictions = await this.objectModel.detect(this.videoElement);
            this.processObjectDetections(predictions);
            this.lastObjectDetection = now;

            this.clearCanvas();
            this.drawObjectDetections(predictions);

        } catch (error) {
            Utils.log(`Object detection error: ${error.message}`, 'error');
        }

        setTimeout(() => this.detectObjects(), CONFIG.OBJECT_DETECTION_INTERVAL);
    }

    // Face detection loop with proper CV implementation
    async detectFaces() {
        if (!this.isDetecting) return;

        const now = Date.now();

        try {
            // Ensure video is ready
            if (!this.videoElement || this.videoElement.videoWidth === 0) {
                setTimeout(() => this.detectFaces(), CONFIG.FACE_DETECTION_INTERVAL);
                return;
            }

            const faces = await this.faceModel.estimateFaces({
                input: this.videoElement,
                returnTensors: false,
                flipHorizontal: false,
                predictIrises: true // Critical for eye tracking
            });

            this.processFaceDetections(faces, now);
            this.drawFaceDetections(faces);
            this.lastFaceDetection = now;

        } catch (error) {
            Utils.log(`Face detection error: ${error.message}`, 'error');
        }

        setTimeout(() => this.detectFaces(), CONFIG.FACE_DETECTION_INTERVAL);
    }

    // Process object detections
    processObjectDetections(predictions) {
        const suspiciousObjects = predictions.filter(prediction => {
            const className = prediction.class.toLowerCase();
            const confidence = prediction.score;

            return CONFIG.SUSPICIOUS_OBJECTS.includes(className) &&
                confidence > CONFIG.OBJECT_CONFIDENCE_THRESHOLD;
        });

        suspiciousObjects.forEach(object => {
            this.triggerEvent({
                type: CONFIG.EVENT_TYPES.OBJECT_DETECTED,
                severity: CONFIG.SEVERITY_LEVELS.HIGH,
                description: `Suspicious object detected: ${object.class} (${Math.round(object.score * 100)}% confidence)`,
                metadata: {
                    objectType: object.class,
                    confidence: object.score,
                    coordinates: object.bbox
                }
            });
        });
    }

    // Process face detections with proper CV logic
    processFaceDetections(faces, now) {
        // 1. NO FACE DETECTION (>10 seconds)
        if (faces.length === 0) {
            if (!this.faceAbsentStartTime) {
                this.faceAbsentStartTime = now;
                Utils.log('Face absent timer started', 'info');
            } else if (now - this.faceAbsentStartTime > CONFIG.FACE_ABSENT_THRESHOLD) {
                const duration = Math.round((now - this.faceAbsentStartTime) / 1000);
                this.triggerEvent({
                    type: CONFIG.EVENT_TYPES.FACE_ABSENT,
                    severity: CONFIG.SEVERITY_LEVELS.CRITICAL,
                    description: `No face detected for ${duration} seconds`,
                    metadata: { duration: now - this.faceAbsentStartTime }
                });
                this.faceAbsentStartTime = now; // Reset to avoid spam
            }

            this.updateFaceStatus('No Face Detected', false);
            this.updateFocusStatus('No Face', false);
            this.updateEyeStatus(false, 0, 0);
            return;
        }

        // Reset face absent timer
        this.faceAbsentStartTime = null;

        // Filter valid faces
        const validFaces = faces.filter(face => this.isValidFace(face));

        if (validFaces.length === 0) {
            this.updateFaceStatus('Poor Quality Face', false);
            return;
        }

        // 2. MULTIPLE FACES DETECTION
        if (validFaces.length > 1) {
            this.triggerEvent({
                type: CONFIG.EVENT_TYPES.MULTIPLE_FACES,
                severity: CONFIG.SEVERITY_LEVELS.HIGH,
                description: `Multiple faces detected (${validFaces.length} faces)`,
                metadata: { faceCount: validFaces.length }
            });

            this.updateFaceStatus(`${validFaces.length} Faces Detected`, true);

            // Use the largest/most confident face for analysis
            const primaryFace = this.selectPrimaryFace(validFaces);
            this.analyzeFaceForCV(primaryFace, now);
            return;
        }

        // 3. SINGLE FACE - ANALYZE FOR FOCUS AND EYE CLOSURE
        const face = validFaces[0];
        this.updateFaceStatus('1 Face Detected', true);
        this.analyzeFaceForCV(face, now);
    }

    // Analyze face for CV requirements
    analyzeFaceForCV(face, now) {
        // 1. FOCUS DETECTION - Not looking at screen for >5 seconds
        this.analyzeFocusCV(face, now);

        // 2. EYE CLOSURE DETECTION - Drowsiness detection
        this.analyzeEyeClosureCV(face, now);
    }

    // Focus detection using proper CV techniques
    analyzeFocusCV(face, now) {
        const gazeDirection = this.calculateGazeDirection(face);
        const headPose = this.calculateHeadPose(face);

        // Determine if looking at screen
        const isLookingAtScreen = this.isLookingAtScreen(gazeDirection, headPose);

        // Add to history
        this.focusHistory.push({
            focused: isLookingAtScreen,
            timestamp: now,
            gazeDirection,
            headPose
        });

        // Keep only last 10 seconds of history
        this.focusHistory = this.focusHistory.filter(item => now - item.timestamp < 10000);

        // Check if consistently not looking at screen
        const recentHistory = this.focusHistory.filter(item => now - item.timestamp < 6000);
        const focusedCount = recentHistory.filter(item => item.focused).length;
        const focusPercentage = focusedCount / recentHistory.length;

        if (focusPercentage < 0.1 && recentHistory.length >= 15) { // Less than 10% focused, more data points
            if (!this.focusLostStartTime) {
                this.focusLostStartTime = now;
                Utils.log('Focus lost timer started', 'info');
            } else if (now - this.focusLostStartTime > CONFIG.FOCUS_LOST_THRESHOLD) {
                const duration = Math.round((now - this.focusLostStartTime) / 1000);
                this.triggerEvent({
                    type: CONFIG.EVENT_TYPES.FOCUS_LOST,
                    severity: CONFIG.SEVERITY_LEVELS.MEDIUM,
                    description: `Not looking at screen for ${duration} seconds`,
                    metadata: {
                        duration: now - this.focusLostStartTime,
                        focusPercentage: Math.round(focusPercentage * 100),
                        gazeDirection,
                        headPose
                    }
                });
                this.focusLostStartTime = now; // Reset
            }
            this.updateFocusStatus('Looking Away', false);
        } else {
            this.focusLostStartTime = null;
            this.updateFocusStatus('Focused', true);
        }

        this.updateFocusScore(Math.round(focusPercentage * 100));
    }

    // Eye closure detection using proper EAR calculation
    analyzeEyeClosureCV(face, now) {
        const leftEyeLandmarks = this.getEyeLandmarks(face, 'left');
        const rightEyeLandmarks = this.getEyeLandmarks(face, 'right');

        if (!leftEyeLandmarks || !rightEyeLandmarks) {
            return;
        }

        // Calculate Eye Aspect Ratio (EAR) for both eyes
        const leftEAR = this.calculateEAR(leftEyeLandmarks);
        const rightEAR = this.calculateEAR(rightEyeLandmarks);
        const avgEAR = (leftEAR + rightEAR) / 2;

        // Establish baseline EAR for this person
        this.updateEARBaseline(avgEAR);

        // Determine if eyes are closed
        const eyesClosed = this.areEyesClosed(avgEAR);
        const isBlink = this.detectBlink(avgEAR, now);

        // Add to history (exclude blinks)
        if (!isBlink) {
            this.eyeClosureHistory.push({
                closed: eyesClosed,
                ear: avgEAR,
                timestamp: now
            });
        }

        // Keep only last 10 seconds
        this.eyeClosureHistory = this.eyeClosureHistory.filter(item => now - item.timestamp < 10000);

        // Check for sustained eye closure
        const recentHistory = this.eyeClosureHistory.filter(item => now - item.timestamp < 5000);
        const closedCount = recentHistory.filter(item => item.closed).length;
        const closurePercentage = closedCount / recentHistory.length;

        if (closurePercentage > 0.7 && recentHistory.length >= 6) { // 70% closed over 3+ seconds
            if (!this.eyeClosureStartTime) {
                this.eyeClosureStartTime = now;
                Utils.log('Eye closure timer started', 'info');
            } else if (now - this.eyeClosureStartTime > CONFIG.EYE_CLOSURE_THRESHOLD) {
                const duration = Math.round((now - this.eyeClosureStartTime) / 1000);
                this.triggerEvent({
                    type: CONFIG.EVENT_TYPES.EYE_CLOSURE,
                    severity: CONFIG.SEVERITY_LEVELS.MEDIUM,
                    description: `Eye closure/drowsiness detected for ${duration} seconds`,
                    metadata: {
                        duration: now - this.eyeClosureStartTime,
                        avgEAR: Math.round(avgEAR * 1000) / 1000,
                        closurePercentage: Math.round(closurePercentage * 100),
                        baseline: this.earBaseline
                    }
                });
                this.eyeClosureStartTime = now; // Reset
            }
        } else {
            this.eyeClosureStartTime = null;
        }

        // Update UI
        const threshold = this.earBaseline ? this.earBaseline * 0.7 : 0.25;
        this.updateEyeStatus(eyesClosed && !isBlink, avgEAR, threshold);

        if (isBlink) {
            this.updateEyeStatusText('Blinking');
        } else if (eyesClosed) {
            this.updateEyeStatusText('Eyes Closed');
        } else {
            this.updateEyeStatusText('Eyes Open');
        }
    }

    // Calculate Eye Aspect Ratio (EAR) - standard CV technique
    calculateEAR(eyeLandmarks) {
        // EAR = (|p2-p6| + |p3-p5|) / (2 * |p1-p4|)
        // Where p1-p6 are the eye landmark points

        const p1 = eyeLandmarks[0]; // Left corner
        const p2 = eyeLandmarks[1]; // Top left
        const p3 = eyeLandmarks[2]; // Top right
        const p4 = eyeLandmarks[3]; // Right corner
        const p5 = eyeLandmarks[4]; // Bottom right
        const p6 = eyeLandmarks[5]; // Bottom left

        // Calculate distances
        const vertical1 = this.euclideanDistance(p2, p6);
        const vertical2 = this.euclideanDistance(p3, p5);
        const horizontal = this.euclideanDistance(p1, p4);

        // Calculate EAR
        const ear = (vertical1 + vertical2) / (2.0 * horizontal);
        return ear;
    }

    // Get eye landmarks from MediaPipe face mesh
    getEyeLandmarks(face, eye) {
        const keypoints = face.scaledMesh;

        if (eye === 'left') {
            // Left eye landmarks (from person's perspective)
            return [
                keypoints[33],  // Left corner
                keypoints[160], // Top left
                keypoints[158], // Top right
                keypoints[133], // Right corner
                keypoints[153], // Bottom right
                keypoints[144]  // Bottom left
            ];
        } else {
            // Right eye landmarks
            return [
                keypoints[362], // Left corner
                keypoints[385], // Top left
                keypoints[387], // Top right
                keypoints[263], // Right corner
                keypoints[373], // Bottom right
                keypoints[380]  // Bottom left
            ];
        }
    }

    // Calculate gaze direction using iris and eye landmarks
    calculateGazeDirection(face) {
        try {
            // Get iris positions if available
            const leftIris = face.annotations?.leftEyeIris?.[0];
            const rightIris = face.annotations?.rightEyeIris?.[0];

            if (leftIris && rightIris) {
                // Use iris position for accurate gaze
                const leftEyeCenter = face.scaledMesh[33];
                const rightEyeCenter = face.scaledMesh[362];

                const leftGaze = {
                    x: (leftIris[0] - leftEyeCenter[0]) / 10,
                    y: (leftIris[1] - leftEyeCenter[1]) / 10
                };

                const rightGaze = {
                    x: (rightIris[0] - rightEyeCenter[0]) / 10,
                    y: (rightIris[1] - rightEyeCenter[1]) / 10
                };

                // Average both eyes
                return {
                    x: (leftGaze.x + rightGaze.x) / 2,
                    y: (leftGaze.y + rightGaze.y) / 2
                };
            }
        } catch (error) {
            // Fallback to basic calculation
        }

        // Fallback: use nose tip relative to face center
        const noseTip = face.scaledMesh[1];
        const faceCenter = this.getFaceCenter(face);

        return {
            x: (noseTip[0] - faceCenter.x) / 100,
            y: (noseTip[1] - faceCenter.y) / 100
        };
    }

    // Calculate head pose using facial landmarks
    calculateHeadPose(face) {
        const keypoints = face.scaledMesh;

        // Key points for head pose estimation
        const noseTip = keypoints[1];
        const leftEye = keypoints[33];
        const rightEye = keypoints[362];
        const leftMouth = keypoints[61];
        const rightMouth = keypoints[291];

        // Calculate angles
        const eyeVector = {
            x: rightEye[0] - leftEye[0],
            y: rightEye[1] - leftEye[1]
        };

        const mouthVector = {
            x: rightMouth[0] - leftMouth[0],
            y: rightMouth[1] - leftMouth[1]
        };

        // Roll angle (head tilt)
        const roll = Math.atan2(eyeVector.y, eyeVector.x);

        // Yaw angle (left/right turn) - simplified
        const faceCenter = this.getFaceCenter(face);
        const yaw = (noseTip[0] - faceCenter.x) / 100;

        // Pitch angle (up/down) - simplified
        const pitch = (noseTip[1] - faceCenter.y) / 100;

        return { yaw, pitch, roll };
    }

    // Determine if looking at screen based on gaze and head pose
    isLookingAtScreen(gazeDirection, headPose) {
        // More lenient thresholds to reduce false positives
        const gazeThreshold = 0.6;  // Increased from 0.3
        const headThreshold = 0.8;  // Increased from 0.4

        const gazeOK = Math.abs(gazeDirection.x) < gazeThreshold &&
            Math.abs(gazeDirection.y) < gazeThreshold;

        const headOK = Math.abs(headPose.yaw) < headThreshold &&
            Math.abs(headPose.pitch) < headThreshold;

        return gazeOK && headOK;
    }

    // Update EAR baseline for personalized detection
    updateEARBaseline(currentEAR) {
        this.earHistory.push(currentEAR);

        // Keep only last 100 measurements
        if (this.earHistory.length > 100) {
            this.earHistory.shift();
        }

        // Calculate baseline as median of recent measurements
        if (this.earHistory.length >= 20) {
            const sorted = [...this.earHistory].sort((a, b) => a - b);
            this.earBaseline = sorted[Math.floor(sorted.length / 2)];

            // Update UI
            this.updateEARBaselineUI();
        }
    }

    // Determine if eyes are closed based on EAR
    areEyesClosed(ear) {
        if (!this.earBaseline) {
            return ear < 0.25; // Default threshold
        }

        // Use 70% of baseline as threshold
        return ear < (this.earBaseline * 0.7);
    }

    // Detect blinks to avoid false positives
    detectBlink(ear, timestamp) {
        // Add to blink history
        this.blinkHistory.push({ ear, timestamp });

        // Keep only last 2 seconds
        this.blinkHistory = this.blinkHistory.filter(item => timestamp - item.timestamp < 2000);

        // Detect rapid EAR changes (blinks)
        if (this.blinkHistory.length >= 3) {
            const recent = this.blinkHistory.slice(-3);
            const earValues = recent.map(item => item.ear);

            // Check for rapid decrease then increase (blink pattern)
            const hasDecrease = earValues[1] < earValues[0] * 0.8;
            const hasIncrease = earValues[2] > earValues[1] * 1.2;

            return hasDecrease && hasIncrease;
        }

        return false;
    }

    // Helper functions
    isValidFace(face) {
        const faceSize = this.calculateFaceSize(face);
        const confidence = this.calculateFaceConfidence(face);

        return faceSize > 50 && confidence > 0.5;
    }

    selectPrimaryFace(faces) {
        // Select the largest face
        return faces.reduce((largest, current) => {
            const largestSize = this.calculateFaceSize(largest);
            const currentSize = this.calculateFaceSize(current);
            return currentSize > largestSize ? current : largest;
        });
    }

    calculateFaceSize(face) {
        const keypoints = face.scaledMesh;
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;

        keypoints.forEach(point => {
            minX = Math.min(minX, point[0]);
            maxX = Math.max(maxX, point[0]);
            minY = Math.min(minY, point[1]);
            maxY = Math.max(maxY, point[1]);
        });

        return Math.max(maxX - minX, maxY - minY);
    }

    calculateFaceConfidence(face) {
        // Simple confidence based on landmark count and distribution
        const keypoints = face.scaledMesh;
        return keypoints && keypoints.length > 400 ? 0.8 : 0.5;
    }

    getFaceCenter(face) {
        const keypoints = face.scaledMesh;
        let sumX = 0, sumY = 0;

        keypoints.forEach(point => {
            sumX += point[0];
            sumY += point[1];
        });

        return {
            x: sumX / keypoints.length,
            y: sumY / keypoints.length
        };
    }

    euclideanDistance(point1, point2) {
        const dx = point1[0] - point2[0];
        const dy = point1[1] - point2[1];
        return Math.sqrt(dx * dx + dy * dy);
    }

    // Drawing functions
    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
    }

    drawObjectDetections(predictions) {
        predictions.forEach(prediction => {
            if (CONFIG.SUSPICIOUS_OBJECTS.includes(prediction.class.toLowerCase()) &&
                prediction.score > CONFIG.OBJECT_CONFIDENCE_THRESHOLD) {

                const [x, y, width, height] = prediction.bbox;

                this.ctx.strokeStyle = '#ff0000';
                this.ctx.lineWidth = 2;
                this.ctx.strokeRect(x, y, width, height);

                this.ctx.fillStyle = '#ff0000';
                this.ctx.font = '16px Arial';
                this.ctx.fillText(
                    `${prediction.class} (${Math.round(prediction.score * 100)}%)`,
                    x, y - 5
                );
            }
        });
    }

    drawFaceDetections(faces) {
        faces.forEach(face => {
            if (this.isValidFace(face)) {
                const keypoints = face.scaledMesh;

                // Draw face outline
                this.ctx.strokeStyle = '#00ff00';
                this.ctx.lineWidth = 1;
                this.ctx.beginPath();

                // Draw key landmarks
                [33, 362, 1, 61, 291].forEach(index => {
                    const point = keypoints[index];
                    this.ctx.beginPath();
                    this.ctx.arc(point[0], point[1], 2, 0, 2 * Math.PI);
                    this.ctx.fillStyle = '#00ff00';
                    this.ctx.fill();
                });
            }
        });
    }

    // UI update functions
    updateFaceStatus(status, isGood) {
        const element = document.getElementById('faceStatus');
        if (element) {
            element.textContent = status;
            element.className = `status ${isGood ? 'good' : 'bad'}`;
        }
    }

    updateFocusStatus(status, isGood) {
        const element = document.getElementById('focusStatus');
        if (element) {
            element.textContent = status;
            element.className = `status ${isGood ? 'good' : 'bad'}`;
        }
    }

    updateFocusScore(score) {
        const element = document.getElementById('focusScore');
        if (element) {
            element.textContent = `${score}%`;
        }
    }

    updateEyeStatus(closed, ear, threshold) {
        const element = document.getElementById('eyeStatus');
        if (element) {
            element.className = `status ${closed ? 'bad' : 'good'}`;
        }

        const earElement = document.getElementById('earValue');
        if (earElement) {
            earElement.textContent = ear.toFixed(3);
        }
    }

    updateEyeStatusText(text) {
        const element = document.getElementById('eyeStatus');
        if (element) {
            element.textContent = text;
        }
    }

    // Update EAR baseline in UI
    updateEARBaselineUI() {
        const element = document.getElementById('earBaseline');
        if (element && this.earBaseline) {
            element.textContent = this.earBaseline.toFixed(3);
        }
    }

    // Event triggering
    triggerEvent(eventData) {
        Utils.log(`Event triggered: ${eventData.type} - ${eventData.description}`, 'warn');

        if (this.onEvent) {
            this.onEvent(eventData);
        }
    }

    // Set callback methods
    setEventCallback(callback) {
        this.onEvent = callback;
    }

    setStatusCallback(callback) {
        this.onStatusUpdate = callback;
    }
}

// Export for use
window.AIDetection = AIDetection;