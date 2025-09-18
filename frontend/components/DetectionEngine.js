import { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';

// Complete AI Detection Engine - Production Ready
// Implements: Focus Detection, Face Detection, Object Detection

// Configuration constants
const CONFIG = {
  FACE_DETECTION_INTERVAL: 200,      // 5 FPS for face detection
  OBJECT_DETECTION_INTERVAL: 1000,   // 1 FPS for object detection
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

// Complete AI Detection Engine Class
class AIDetectionEngine {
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
    this.onStatsUpdate = null;
  }
  
  // Initialize AI models
  async initialize() {
    try {
      console.log('🔄 Loading AI models for CV detection...');
      this.updateLoadingProgress(10);
      
      // Initialize TensorFlow.js
      await tf.ready();
      console.log('✅ TensorFlow.js loaded');
      this.updateLoadingProgress(20);
      
      // Create processing canvas
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d');
      this.updateLoadingProgress(30);
      
      // Load models in parallel
      const [objectModel, faceModel, faceMesh] = await Promise.all([
        this.loadObjectModel(),
        this.loadFaceModel(),
        this.loadFaceMeshModel()
      ]);
      
      this.objectModel = objectModel;
      this.faceModel = faceModel;
      this.faceMesh = faceMesh;
      this.updateLoadingProgress(100);
      
      this.isLoaded = true;
      console.log('✅ All CV models loaded successfully');
      
      if (this.onStatusUpdate) {
        this.onStatusUpdate('CV Ready');
      }
      
    } catch (error) {
      console.error(`❌ Error loading CV models: ${error.message}`);
      throw error;
    }
  }
  
  async loadObjectModel() {
    try {
      const cocoSsd = await import('@tensorflow-models/coco-ssd');
      const model = await cocoSsd.load({
        base: 'lite_mobilenet_v2'
      });
      console.log('✅ COCO-SSD object detection model loaded');
      this.updateLoadingProgress(50);
      return model;
    } catch (error) {
      console.warn('⚠️ COCO-SSD failed to load:', error.message);
      return null;
    }
  }
  
  async loadFaceModel() {
    try {
      const blazeface = await import('@tensorflow-models/blazeface');
      const model = await blazeface.load();
      console.log('✅ BlazeFace model loaded');
      this.updateLoadingProgress(70);
      return model;
    } catch (error) {
      console.warn('⚠️ BlazeFace failed to load:', error.message);
      return null;
    }
  }
  
  async loadFaceMeshModel() {
    try {
      const faceLandmarksDetection = await import('@tensorflow-models/face-landmarks-detection');
      const model = await faceLandmarksDetection.load(
        faceLandmarksDetection.SupportedPackages.mediapipeFacemesh,
        {
          maxFaces: 3,
          refineLandmarks: true,
          minDetectionConfidence: 0.7,
          minTrackingConfidence: 0.7
        }
      );
      console.log('✅ MediaPipe FaceMesh model loaded');
      this.updateLoadingProgress(90);
      return model;
    } catch (error) {
      console.warn('⚠️ FaceMesh failed to load:', error.message);
      return null;
    }
  }
  
  // Update loading progress
  updateLoadingProgress(progress) {
    if (this.onStatusUpdate) {
      this.onStatusUpdate({ progress });
    }
  }
  
  // Start detection
  startDetection(videoElement) {
    if (!this.isLoaded) {
      throw new Error('CV models not loaded');
    }
    
    this.videoElement = videoElement;
    this.isDetecting = true;
    
    // Set canvas dimensions to match video
    this.canvas.width = this.videoElement.videoWidth || 640;
    this.canvas.height = this.videoElement.videoHeight || 480;
    
    console.log('🚀 CV detection started');
    console.log(`📐 Processing: ${this.canvas.width}x${this.canvas.height}`);
    
    // Start detection loops
    this.detectObjects();
    this.detectFaces();
  }
  
  // Stop detection
  stopDetection() {
    this.isDetecting = false;
    console.log('⏹️ CV detection stopped');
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
      if (this.objectModel && this.videoElement.readyState >= 2) {
        // Draw video frame to canvas for processing
        this.ctx.drawImage(this.videoElement, 0, 0, this.canvas.width, this.canvas.height);
        
        // Detect objects
        const predictions = await this.objectModel.detect(this.canvas);
        this.processObjectDetections(predictions);
        this.lastObjectDetection = now;
        
        this.stats.objectDetections++;
        this.updateStats();
      }
    } catch (error) {
      console.error(`Object detection error: ${error.message}`);
    }
    
    setTimeout(() => this.detectObjects(), CONFIG.OBJECT_DETECTION_INTERVAL);
  }
  
  // Face detection loop with proper CV implementation
  async detectFaces() {
    if (!this.isDetecting) return;
    
    const now = Date.now();
    
    try {
      // Ensure video is ready
      if (!this.videoElement || this.videoElement.videoWidth === 0 || this.videoElement.readyState < 2) {
        setTimeout(() => this.detectFaces(), CONFIG.FACE_DETECTION_INTERVAL);
        return;
      }
      
      let faces = [];
      let faceMeshResults = [];
      
      // Draw current frame to canvas
      this.ctx.drawImage(this.videoElement, 0, 0, this.canvas.width, this.canvas.height);
      
      // Use both models for comprehensive detection
      if (this.faceModel) {
        faces = await this.faceModel.estimateFaces(this.canvas, false);
      }
      
      if (this.faceMesh) {
        faceMeshResults = await this.faceMesh.estimateFaces({
          input: this.canvas,
          returnTensors: false,
          flipHorizontal: false,
          predictIrises: true
        });
      }
      
      // Process detections
      this.processFaceDetections(faces, faceMeshResults, now);
      this.lastFaceDetectionTime = now;
      
      if (faces.length > 0 || faceMeshResults.length > 0) {
        this.stats.faceDetections++;
        this.stats.totalDetections++;
        this.updateStats();
      }
      
    } catch (error) {
      console.error(`Face detection error: ${error.message}`);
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
      // Prevent spam - only trigger if not detected recently
      const eventKey = `object_${object.class}`;
      const now = Date.now();
      
      if (!this.lastEventTime[eventKey] || now - this.lastEventTime[eventKey] > 5000) {
        this.lastEventTime[eventKey] = now;
        
        console.log(`🚨 Suspicious object detected: ${object.class} (${Math.round(object.score * 100)}%)`);
        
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
      }
    });
  }
  
  // Process face detections with proper CV logic
  processFaceDetections(faces, faceMeshResults, now) {
    const totalFaces = faces.length + faceMeshResults.length;
    
    // 1. NO FACE DETECTION (>10 seconds)
    if (totalFaces === 0) {
      if (!this.faceAbsentStartTime) {
        this.faceAbsentStartTime = now;
        console.log('⚠️ Face absent timer started');
      } else if (now - this.faceAbsentStartTime > CONFIG.FACE_ABSENT_THRESHOLD) {
        const duration = Math.round((now - this.faceAbsentStartTime) / 1000);
        
        // Prevent spam
        if (!this.lastEventTime['face_absent'] || now - this.lastEventTime['face_absent'] > 10000) {
          this.lastEventTime['face_absent'] = now;
          
          console.log(`🚨 No face detected for ${duration} seconds`);
          
          this.triggerEvent({
            type: CONFIG.EVENT_TYPES.FACE_ABSENT,
            severity: CONFIG.SEVERITY_LEVELS.CRITICAL,
            description: `No face detected for ${duration} seconds`,
            metadata: { duration: now - this.faceAbsentStartTime }
          });
        }
      }
      return;
    }
    
    // Reset face absent timer
    this.faceAbsentStartTime = null;
    
    // 2. MULTIPLE FACES DETECTION
    if (totalFaces > 1) {
      // Prevent spam
      if (!this.lastEventTime['multiple_faces'] || now - this.lastEventTime['multiple_faces'] > 5000) {
        this.lastEventTime['multiple_faces'] = now;
        this.stats.multipleFaceEvents++;
        this.updateStats();
        
        console.log(`🚨 Multiple faces detected: ${totalFaces} faces`);
        
        this.triggerEvent({
          type: CONFIG.EVENT_TYPES.MULTIPLE_FACES,
          severity: CONFIG.SEVERITY_LEVELS.HIGH,
          description: `Multiple faces detected (${totalFaces} faces)`,
          metadata: { faceCount: totalFaces }
        });
      }
    }
    
    // 3. FOCUS DETECTION using FaceMesh if available
    if (faceMeshResults.length > 0) {
      this.analyzeFocusDetection(faceMeshResults[0], now);
    } else if (faces.length > 0) {
      this.analyzeFocusDetectionBasic(faces[0], now);
    }
  }
  
  // Advanced focus detection using FaceMesh landmarks
  analyzeFocusDetection(face, now) {
    try {
      const keypoints = face.scaledMesh;
      if (!keypoints || keypoints.length < 468) return;
      
      // Calculate gaze direction using eye landmarks
      const leftEye = this.getEyeCenter(keypoints, 'left');
      const rightEye = this.getEyeCenter(keypoints, 'right');
      const noseTip = keypoints[1]; // Nose tip landmark
      
      // Calculate head pose
      const headPose = this.calculateHeadPose(keypoints);
      
      // Determine if looking at screen
      const isLookingAtScreen = this.isLookingAtScreen(headPose, leftEye, rightEye, noseTip);
      
      // Add to focus history
      this.focusHistory.push({
        focused: isLookingAtScreen,
        timestamp: now,
        headPose
      });
      
      // Keep only last 10 seconds of history
      this.focusHistory = this.focusHistory.filter(item => now - item.timestamp < 10000);
      
      // Check for sustained focus loss
      const recentHistory = this.focusHistory.filter(item => now - item.timestamp < 6000);
      const focusedCount = recentHistory.filter(item => item.focused).length;
      const focusPercentage = focusedCount / recentHistory.length;
      
      if (focusPercentage < 0.2 && recentHistory.length >= 15) { // Less than 20% focused
        if (!this.focusLostStartTime) {
          this.focusLostStartTime = now;
          console.log('⚠️ Focus lost timer started');
        } else if (now - this.focusLostStartTime > CONFIG.FOCUS_LOST_THRESHOLD) {
          const duration = Math.round((now - this.focusLostStartTime) / 1000);
          
          // Prevent spam
          if (!this.lastEventTime['focus_lost'] || now - this.lastEventTime['focus_lost'] > 8000) {
            this.lastEventTime['focus_lost'] = now;
            this.stats.focusEvents++;
            this.updateStats();
            
            console.log(`🚨 User looking away for ${duration} seconds`);
            
            this.triggerEvent({
              type: CONFIG.EVENT_TYPES.FOCUS_LOST,
              severity: CONFIG.SEVERITY_LEVELS.MEDIUM,
              description: `User looking away from screen for ${duration} seconds`,
              metadata: {
                duration: now - this.focusLostStartTime,
                focusPercentage: Math.round(focusPercentage * 100),
                headPose
              }
            });
          }
        }
      } else {
        this.focusLostStartTime = null;
      }
      
    } catch (error) {
      console.error('Focus detection error:', error);
    }
  }
  
  // Basic focus detection using BlazeFace
  analyzeFocusDetectionBasic(face, now) {
    try {
      // Simple focus detection based on face position and size
      const faceBox = face.topLeft ? {
        x: face.topLeft[0],
        y: face.topLeft[1],
        width: face.bottomRight[0] - face.topLeft[0],
        height: face.bottomRight[1] - face.topLeft[1]
      } : null;
      
      if (!faceBox) return;
      
      // Check if face is centered (basic focus indicator)
      const centerX = this.canvas.width / 2;
      const centerY = this.canvas.height / 2;
      const faceCenterX = faceBox.x + faceBox.width / 2;
      const faceCenterY = faceBox.y + faceBox.height / 2;
      
      const offsetX = Math.abs(faceCenterX - centerX) / centerX;
      const offsetY = Math.abs(faceCenterY - centerY) / centerY;
      
      // Consider focused if face is reasonably centered
      const isLookingAtScreen = offsetX < 0.3 && offsetY < 0.3;
      
      // Add to focus history
      this.focusHistory.push({
        focused: isLookingAtScreen,
        timestamp: now,
        offset: { x: offsetX, y: offsetY }
      });
      
      // Keep only last 10 seconds of history
      this.focusHistory = this.focusHistory.filter(item => now - item.timestamp < 10000);
      
      // Check for sustained focus loss
      const recentHistory = this.focusHistory.filter(item => now - item.timestamp < 6000);
      const focusedCount = recentHistory.filter(item => item.focused).length;
      const focusPercentage = focusedCount / recentHistory.length;
      
      if (focusPercentage < 0.3 && recentHistory.length >= 10) {
        if (!this.focusLostStartTime) {
          this.focusLostStartTime = now;
        } else if (now - this.focusLostStartTime > CONFIG.FOCUS_LOST_THRESHOLD) {
          const duration = Math.round((now - this.focusLostStartTime) / 1000);
          
          if (!this.lastEventTime['focus_lost'] || now - this.lastEventTime['focus_lost'] > 8000) {
            this.lastEventTime['focus_lost'] = now;
            this.stats.focusEvents++;
            this.updateStats();
            
            console.log(`🚨 User looking away for ${duration} seconds (basic detection)`);
            
            this.triggerEvent({
              type: CONFIG.EVENT_TYPES.FOCUS_LOST,
              severity: CONFIG.SEVERITY_LEVELS.MEDIUM,
              description: `User looking away from screen for ${duration} seconds`,
              metadata: {
                duration: now - this.focusLostStartTime,
                focusPercentage: Math.round(focusPercentage * 100),
                detectionMethod: 'basic'
              }
            });
          }
        }
      } else {
        this.focusLostStartTime = null;
      }
      
    } catch (error) {
      console.error('Basic focus detection error:', error);
    }
  }
  
  // Helper functions for focus detection
  getEyeCenter(keypoints, eye) {
    // Get eye center from MediaPipe landmarks
    if (eye === 'left') {
      // Left eye landmarks (from person's perspective)
      const leftEyePoints = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
      let sumX = 0, sumY = 0;
      leftEyePoints.forEach(idx => {
        sumX += keypoints[idx][0];
        sumY += keypoints[idx][1];
      });
      return [sumX / leftEyePoints.length, sumY / leftEyePoints.length];
    } else {
      // Right eye landmarks
      const rightEyePoints = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
      let sumX = 0, sumY = 0;
      rightEyePoints.forEach(idx => {
        sumX += keypoints[idx][0];
        sumY += keypoints[idx][1];
      });
      return [sumX / rightEyePoints.length, sumY / rightEyePoints.length];
    }
  }
  
  calculateHeadPose(keypoints) {
    // Calculate head pose using key facial landmarks
    const noseTip = keypoints[1];
    const leftEye = keypoints[33];
    const rightEye = keypoints[362];
    const leftMouth = keypoints[61];
    const rightMouth = keypoints[291];
    
    // Calculate face center
    const faceCenter = [
      (leftEye[0] + rightEye[0]) / 2,
      (leftEye[1] + rightEye[1]) / 2
    ];
    
    // Calculate yaw (left/right rotation)
    const eyeVector = [rightEye[0] - leftEye[0], rightEye[1] - leftEye[1]];
    const yaw = Math.atan2(noseTip[0] - faceCenter[0], Math.abs(eyeVector[0])) * (180 / Math.PI);
    
    // Calculate pitch (up/down rotation)
    const pitch = Math.atan2(noseTip[1] - faceCenter[1], Math.abs(eyeVector[0])) * (180 / Math.PI);
    
    // Calculate roll (tilt)
    const roll = Math.atan2(eyeVector[1], eyeVector[0]) * (180 / Math.PI);
    
    return { yaw, pitch, roll };
  }
  
  isLookingAtScreen(headPose, leftEye, rightEye, noseTip) {
    // Determine if user is looking at screen based on head pose and eye position
    const yawThreshold = 25; // degrees
    const pitchThreshold = 20; // degrees
    
    // Check head pose
    const headOK = Math.abs(headPose.yaw) < yawThreshold && 
                   Math.abs(headPose.pitch) < pitchThreshold;
    
    // Additional check: eyes should be roughly aligned horizontally
    const eyeAlignment = Math.abs(leftEye[1] - rightEye[1]) < 20;
    
    return headOK && eyeAlignment;
  }
  
  // Validation helpers
  isValidFace(face) {
    if (face.probability && face.probability.length > 0) {
      const confidence = Math.max(...face.probability);
      return confidence > 0.7;
    }
    return true;
  }
  
  selectPrimaryFace(faces) {
    // Select the face with highest confidence
    return faces.reduce((best, current) => {
      const bestConf = best.probability ? Math.max(...best.probability) : 0;
      const currentConf = current.probability ? Math.max(...current.probability) : 0;
      return currentConf > bestConf ? current : best;
    });
  }
  
  // Event triggering
  triggerEvent(eventData) {
    console.log(`🚨 Event: ${eventData.type} - ${eventData.description}`);
    
    if (this.onEvent) {
      this.onEvent({
        ...eventData,
        timestamp: Date.now()
      });
    }
  }
  
  // Update stats
  updateStats() {
    if (this.onStatsUpdate) {
      this.onStatsUpdate(this.stats);
    }
  }
  
  // Get status
  getStatus() {
    return {
      isLoaded: this.isLoaded,
      isDetecting: this.isDetecting,
      stats: this.stats,
      faceAbsent: !!this.faceAbsentStartTime,
      focusLost: !!this.focusLostStartTime,
      eyesClosed: !!this.eyeClosureStartTime,
      earBaseline: this.earBaseline
    };
  }
  
  // Set callbacks
  setEventCallback(callback) {
    this.onEvent = callback;
  }
  
  setStatusCallback(callback) {
    this.onStatusUpdate = callback;
  }
  
  setStatsCallback(callback) {
    this.onStatsUpdate = callback;
  }
}

// React Hook Implementation
export default function useDetectionEngine({ videoRef, sessionId, userId, userRole }) {
  const [isDetecting, setIsDetecting] = useState(false);
  const [mlModelsLoaded, setMlModelsLoaded] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [detectionStats, setDetectionStats] = useState({
    totalDetections: 0,
    faceDetections: 0,
    objectDetections: 0,
    focusEvents: 0,
    eyeClosureEvents: 0,
    blinkCount: 0,
    multipleFaceEvents: 0
  });
  
  const engineRef = useRef(null);
  const canvasRef = useRef(null);
  
  // Initialize detection engine
  useEffect(() => {
    const initEngine = async () => {
      try {
        console.log('🔄 Initializing AI Detection Engine...');
        
        // Create detection engine instance
        engineRef.current = new AIDetectionEngine();
        
        // Set up callbacks
        engineRef.current.setStatusCallback((status) => {
          if (status.progress !== undefined) {
            setLoadingProgress(status.progress);
          }
        });
        
        engineRef.current.setStatsCallback((stats) => {
          setDetectionStats(stats);
        });
        
        engineRef.current.setEventCallback(async (event) => {
          console.log('📨 Detection Event:', event);
          
          // Send event to backend
          try {
            const response = await fetch('/api/events', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                sessionId: sessionId,
                eventType: event.type,
                timestamp: new Date(event.timestamp),
                duration: event.metadata?.duration ? Math.round(event.metadata.duration / 1000) : 0,
                confidence: event.metadata?.confidence || 0,
                description: event.description,
                severity: event.severity,
                screenshot: null // Could add screenshot capture here
              })
            });
            
            if (response.ok) {
              console.log('✅ Event sent to backend');
            } else {
              console.error('❌ Failed to send event to backend');
            }
          } catch (error) {
            console.error('❌ Error sending event to backend:', error);
          }
        });
        
        // Initialize models
        await engineRef.current.initialize();
        setMlModelsLoaded(true);
        
        // Create canvas
        if (!canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
          canvasRef.current.style.display = 'none';
          document.body.appendChild(canvasRef.current);
        }
        
      } catch (error) {
        console.error('❌ Failed to initialize detection engine:', error);
      }
    };
    
    initEngine();
    
    return () => {
      if (engineRef.current) {
        engineRef.current.stopDetection();
      }
    };
  }, []);
  
  // Auto-start detection when ready
  useEffect(() => {
    const startDetectionWhenReady = () => {
      if (mlModelsLoaded && 
          videoRef?.current && 
          videoRef.current.readyState >= 2 && 
          videoRef.current.videoWidth > 0 &&
          engineRef.current &&
          !isDetecting) {
        
        console.log('🎯 Starting detection - all conditions met');
        console.log(`📹 Video dimensions: ${videoRef.current.videoWidth}x${videoRef.current.videoHeight}`);
        
        try {
          engineRef.current.startDetection(videoRef.current);
          setIsDetecting(true);
        } catch (error) {
          console.error('❌ Failed to start detection:', error);
        }
      }
    };
    
    // Check immediately
    startDetectionWhenReady();
    
    // Also check when video loads
    const video = videoRef?.current;
    if (video) {
      const handleLoadedMetadata = () => {
        console.log('📹 Video metadata loaded');
        setTimeout(startDetectionWhenReady, 500); // Small delay to ensure video is ready
      };
      
      const handleCanPlay = () => {
        console.log('📹 Video can play');
        setTimeout(startDetectionWhenReady, 500);
      };
      
      video.addEventListener('loadedmetadata', handleLoadedMetadata);
      video.addEventListener('canplay', handleCanPlay);
      
      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMetadata);
        video.removeEventListener('canplay', handleCanPlay);
      };
    }
  }, [mlModelsLoaded, videoRef?.current, isDetecting]);
  
  // Public API
  const startDetection = () => {
    if (engineRef.current && videoRef?.current) {
      try {
        engineRef.current.startDetection(videoRef.current);
        setIsDetecting(true);
      } catch (error) {
        console.error('❌ Failed to start detection:', error);
      }
    }
  };
  
  const stopDetection = () => {
    if (engineRef.current) {
      engineRef.current.stopDetection();
      setIsDetecting(false);
    }
  };
  
  const getDetectionStatus = () => {
    const engineStatus = engineRef.current?.getStatus() || {};
    return {
      isDetecting,
      modelsLoaded: mlModelsLoaded,
      progress: loadingProgress,
      stats: detectionStats,
      ...engineStatus
    };
  };
  
  return {
    isDetecting,
    mlModelsLoaded,
    loadingProgress,
    detectionStats,
    startDetection,
    stopDetection,
    getDetectionStatus
  };
}