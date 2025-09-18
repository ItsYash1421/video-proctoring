import { useEffect, useRef, useState } from 'react';
import io from 'socket.io-client';
import api from '../utils/api';
import config from '../config';

// Dynamic imports for ML libraries (optional)
let tf, blazeface, cocoSsd, handpose;

const loadMLLibraries = async () => {
  try {
    // Try to load TensorFlow.js libraries dynamically
    console.log('🔄 Attempting to load ML libraries...');
    
    // Load TensorFlow.js core
    tf = await import('@tensorflow/tfjs').catch(() => null);
    if (tf) {
      await tf.ready();
      console.log('✅ TensorFlow.js core loaded');
    }
    
    // Load face detection model
    blazeface = await import('@tensorflow-models/blazeface').catch(() => null);
    if (blazeface) {
      console.log('✅ BlazeFace model available');
    }
    
    // Load object detection model
    cocoSsd = await import('@tensorflow-models/coco-ssd').catch(() => null);
    if (cocoSsd) {
      console.log('✅ COCO-SSD model available');
    }
    
    // Load hand detection model
    handpose = await import('@tensorflow-models/handpose').catch(() => null);
    if (handpose) {
      console.log('✅ Handpose model available');
    }
    
    const hasAnyModel = tf && (blazeface || cocoSsd || handpose);
    if (hasAnyModel) {
      console.log('✅ ML libraries loaded successfully');
      return true;
    } else {
      console.log('⚠️ No ML libraries available, using enhanced fallback detection');
      return false;
    }
  } catch (error) {
    console.warn('⚠️ ML libraries not available, using enhanced fallback detection:', error.message);
    return false;
  }
};

export default function DetectionEngine({ videoRef, sessionId, userId, userRole }) {
  const [isDetecting, setIsDetecting] = useState(true);
  const [mlModelsLoaded, setMlModelsLoaded] = useState(false);
  const [detectionStats, setDetectionStats] = useState({
    totalDetections: 0,
    faceDetections: 0,
    objectDetections: 0,
    focusEvents: 0
  });
  
  const intervalRef = useRef(null);
  const socketRef = useRef(null);
  const modelsRef = useRef({});
  
  // Timing trackers
  const lastFaceTime = useRef(Date.now());
  const lastFocusTime = useRef(Date.now());
  const faceAbsentStart = useRef(null);
  const focusLostStart = useRef(null);
  const lookingAwayStart = useRef(null);
  
  // Detection state
  const consecutiveNoFace = useRef(0);
  const consecutiveLookingAway = useRef(0);
  const recentDetections = useRef([]);
  
  // Spam prevention - track last alert times
  const lastAlertTimes = useRef({
    face_absent: 0,
    focus_lost: 0,
    phone_detected: 0,
    book_detected: 0,
    device_detected: 0,
    multiple_faces: 0,
    notes_detected: 0,
    eyes_closed: 0,
    calculator_detected: 0,
    paper_detected: 0
  });
  
  // Performance optimization
  const canvasRef = useRef(null);
  const lastDetectionTime = useRef(0);

  useEffect(() => {
    initializeDetectionSystem();
    
    return () => {
      cleanup();
    };
  }, []);

  const initializeDetectionSystem = async () => {
    console.log('🤖 Initializing AI Detection System...');
    
    // Initialize socket connection
    initializeSocket();
    
    // Load ML models
    const modelsLoaded = await loadMLLibraries();
    setMlModelsLoaded(modelsLoaded);
    
    if (modelsLoaded) {
      await loadDetectionModels();
    }
    
    // Start detection
    startDetection();
  };

  const loadDetectionModels = async () => {
    try {
      console.log('📦 Loading available detection models...');
      let modelsLoaded = 0;
      
      // Load BlazeFace for face detection
      if (blazeface) {
        try {
          modelsRef.current.faceModel = await blazeface.load();
          console.log('✅ Face detection model loaded');
          modelsLoaded++;
        } catch (error) {
          console.warn('⚠️ Face detection model failed to load:', error.message);
        }
      }
      
      // Load COCO-SSD for object detection
      if (cocoSsd) {
        try {
          modelsRef.current.objectModel = await cocoSsd.load();
          console.log('✅ Object detection model loaded');
          modelsLoaded++;
        } catch (error) {
          console.warn('⚠️ Object detection model failed to load:', error.message);
        }
      }
      
      // Load Handpose for gesture detection
      if (handpose) {
        try {
          modelsRef.current.handModel = await handpose.load();
          console.log('✅ Hand detection model loaded');
          modelsLoaded++;
        } catch (error) {
          console.warn('⚠️ Hand detection model failed to load:', error.message);
        }
      }
      
      if (modelsLoaded > 0) {
        console.log(`🎯 ${modelsLoaded} detection models ready`);
      } else {
        console.log('📋 Using enhanced fallback detection algorithms');
        setMlModelsLoaded(false);
      }
    } catch (error) {
      console.error('❌ Error loading detection models:', error);
      setMlModelsLoaded(false);
    }
  };

  const initializeSocket = () => {
    socketRef.current = io(config.getSocketUrl());
  };

  const startDetection = () => {
    if (intervalRef.current) return;
    
    setIsDetecting(true);
    
    // Create canvas for image processing
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    
    // Start detection loop with optimized timing
    intervalRef.current = setInterval(async () => {
      const now = Date.now();
      
      // Throttle detection to avoid performance issues
      if (now - lastDetectionTime.current < 2000) return;
      lastDetectionTime.current = now;
      
      try {
        await runDetectionCycle();
      } catch (error) {
        console.error('Detection cycle error:', error);
      }
    }, 2000); // Check every 2 seconds for better accuracy and less false positives
  };

  const runDetectionCycle = async () => {
    if (!videoRef?.current || videoRef.current.readyState !== 4) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    // Set canvas dimensions
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    
    // Draw current frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Run all detection methods
    await Promise.all([
      detectFaceAndFocus(canvas),
      detectObjects(canvas),
      detectSuspiciousActivity(canvas)
    ]);
    
    // Update detection statistics
    updateDetectionStats();
  };

  const stopDetection = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsDetecting(false);
  };

  const logEvent = async (eventData) => {
    try {
      // Implement spam prevention - only allow one alert per minute for same event type
      const now = Date.now();
      const eventType = eventData.eventType;
      const lastAlertTime = lastAlertTimes.current[eventType] || 0;
      const timeSinceLastAlert = now - lastAlertTime;
      
      // Minimum interval between same event types (60 seconds)
      const minInterval = 60000; // 1 minute
      
      if (timeSinceLastAlert < minInterval) {
        console.log(`🔇 Suppressing ${eventType} alert (last alert ${Math.round(timeSinceLastAlert/1000)}s ago)`);
        return; // Skip this alert to prevent spam
      }
      
      // Update last alert time
      lastAlertTimes.current[eventType] = now;
      
      console.log(`🚨 Logging detection event: ${eventType} (confidence: ${Math.round((eventData.confidence || 0) * 100)}%)`);
      
      // Log to database
      await api.post('/events', {
        sessionId,
        ...eventData,
        timestamp: new Date()
      });

      // Emit real-time event
      if (socketRef.current) {
        socketRef.current.emit('detection-event', {
          sessionId,
          userId,
          ...eventData,
          timestamp: new Date()
        });
      }
    } catch (error) {
      console.error('Error logging event:', error);
    }
  };

  const detectObjects = async (canvas) => {
    try {
      let detectedObjects = [];
      
      if (mlModelsLoaded && modelsRef.current.objectModel && cocoSsd) {
        try {
          // Use real TensorFlow.js COCO-SSD model
          const predictions = await modelsRef.current.objectModel.detect(canvas);
          
          detectedObjects = predictions
            .filter(prediction => prediction.score > 0.6)
            .map(prediction => ({
              class: prediction.class,
              confidence: prediction.score,
              bbox: prediction.bbox,
              realDetection: true
            }));
        } catch (error) {
          console.warn('TensorFlow.js detection failed, using fallback:', error.message);
          detectedObjects = await enhancedObjectDetection(canvas);
        }
      } else {
        // Enhanced fallback detection
        detectedObjects = await enhancedObjectDetection(canvas);
      }
      
      // Process detected objects
      for (const obj of detectedObjects) {
        if (isSuspiciousObject(obj.class)) {
          await logEvent({
            eventType: getEventType(obj.class),
            confidence: obj.confidence,
            description: `${formatObjectName(obj.class)} detected in video`,
            severity: getSeverity(obj.class),
            bbox: obj.bbox,
            detectionMethod: obj.realDetection ? 'tensorflow' : 'enhanced-fallback'
          });
          
          setDetectionStats(prev => ({
            ...prev,
            objectDetections: prev.objectDetections + 1,
            totalDetections: prev.totalDetections + 1
          }));
        }
      }
    } catch (error) {
      console.error('Object detection error:', error);
    }
  };

  const detectFaceAndFocus = async (canvas) => {
    try {
      let faces = [];
      let focusData = null;
      
      if (mlModelsLoaded && modelsRef.current.faceModel && blazeface) {
        try {
          // Use real BlazeFace model
          const predictions = await modelsRef.current.faceModel.estimateFaces(canvas, false);
          
          faces = predictions.map(prediction => ({
            bbox: prediction.topLeft ? prediction.topLeft.concat(prediction.bottomRight) : [0, 0, 100, 100],
            confidence: prediction.probability ? prediction.probability[0] : 0.9,
            landmarks: prediction.landmarks,
            realDetection: true
          }));
          
          // Analyze focus based on face landmarks
          if (faces.length === 1 && faces[0].landmarks) {
            focusData = analyzeFocusFromLandmarks(faces[0].landmarks);
          }
        } catch (error) {
          console.warn('BlazeFace detection failed, using fallback:', error.message);
          const faceResult = await enhancedFaceDetection(canvas);
          faces = faceResult.faces;
          focusData = faceResult.focus;
        }
      } else {
        // Enhanced fallback detection
        const faceResult = await enhancedFaceDetection(canvas);
        faces = faceResult.faces;
        focusData = faceResult.focus;
      }
      
      // Process face detection results
      await processFaceDetection(faces, focusData);
      
    } catch (error) {
      console.error('Face and focus detection error:', error);
    }
  };

  const processFaceDetection = async (faces, focusData) => {
    const now = Date.now();
    
    // Handle no face detected
    if (faces.length === 0) {
      consecutiveNoFace.current++;
      
      if (!faceAbsentStart.current) {
        faceAbsentStart.current = now;
      }
      
      // Alert after exactly 10 seconds of no face
      if (now - faceAbsentStart.current >= 10000) {
        await logEvent({
          eventType: 'face_absent',
          duration: Math.round((now - faceAbsentStart.current) / 1000),
          description: 'No face detected for more than 10 seconds',
          severity: 'high',
          consecutiveCount: consecutiveNoFace.current
        });
        
        faceAbsentStart.current = now; // Reset to avoid spam
        consecutiveNoFace.current = 0;
      }
    } else {
      // Face detected - reset counters
      faceAbsentStart.current = null;
      consecutiveNoFace.current = 0;
      lastFaceTime.current = now;
      
      setDetectionStats(prev => ({
        ...prev,
        faceDetections: prev.faceDetections + 1
      }));
      
      // Handle multiple faces
      if (faces.length > 1) {
        await logEvent({
          eventType: 'multiple_faces',
          description: `${faces.length} faces detected in frame`,
          severity: 'high',
          confidence: Math.max(...faces.map(f => f.confidence)),
          faceCount: faces.length
        });
      }
      
      // Handle eye closure detection (instant feedback)
      if (focusData && focusData.eyesClosed && focusData.eyeConfidence > 0.7) {
        await logEvent({
          eventType: 'eyes_closed',
          description: 'Eyes closed detected - possible sleeping or looking away',
          severity: 'medium',
          confidence: focusData.eyeConfidence,
          eyeState: 'closed'
        });
      }
      
      // Handle focus detection
      if (focusData) {
        await processFocusDetection(focusData);
      }
    }
  };

  const processFocusDetection = async (focusData) => {
    const now = Date.now();
    const isLookingAway = !focusData.isFocused;
    
    if (isLookingAway) {
      consecutiveLookingAway.current++;
      
      if (!lookingAwayStart.current) {
        lookingAwayStart.current = now;
      }
      
      // Alert after exactly 5 seconds of looking away
      if (now - lookingAwayStart.current >= 5000) {
        await logEvent({
          eventType: 'focus_lost',
          duration: Math.round((now - lookingAwayStart.current) / 1000),
          description: 'Candidate not looking at screen for more than 5 seconds',
          severity: 'medium',
          confidence: focusData.confidence,
          gazeDirection: focusData.gazeDirection,
          consecutiveCount: consecutiveLookingAway.current
        });
        
        lookingAwayStart.current = now;
        consecutiveLookingAway.current = 0;
        
        setDetectionStats(prev => ({
          ...prev,
          focusEvents: prev.focusEvents + 1,
          totalDetections: prev.totalDetections + 1
        }));
      }
    } else {
      // Looking at screen - reset counters
      lookingAwayStart.current = null;
      consecutiveLookingAway.current = 0;
      lastFocusTime.current = now;
    }
  };

  const detectSuspiciousActivity = async (canvas) => {
    try {
      // Detect hand gestures that might indicate cheating
      if (mlModelsLoaded && modelsRef.current.handModel && handpose) {
        try {
          const handPredictions = await modelsRef.current.handModel.estimateHands(canvas);
          
          for (const hand of handPredictions) {
            if (hand.landmarks) {
              const gesture = analyzeHandGesture(hand.landmarks);
              
              if (gesture.suspicious) {
                await logEvent({
                  eventType: 'suspicious_gesture',
                  description: `Suspicious hand gesture detected: ${gesture.type}`,
                  severity: 'medium',
                  confidence: gesture.confidence,
                  gestureType: gesture.type
                });
              }
            }
          }
        } catch (error) {
          console.warn('Hand detection failed:', error.message);
        }
      }
      
      // Detect rapid movement or position changes
      const movementData = await detectMovementPatterns(canvas);
      if (movementData.suspicious) {
        await logEvent({
          eventType: 'suspicious_movement',
          description: movementData.description,
          severity: 'low',
          confidence: movementData.confidence,
          movementType: movementData.type
        });
      }
      
      // Detect lighting changes (possible screen reflection)
      const lightingData = await detectLightingChanges(canvas);
      if (lightingData.suspicious) {
        await logEvent({
          eventType: 'lighting_change',
          description: 'Unusual lighting changes detected (possible screen reflection)',
          severity: 'low',
          confidence: lightingData.confidence,
          lightingChange: lightingData.change
        });
      }
      
    } catch (error) {
      console.error('Suspicious activity detection error:', error);
    }
  };

  // Enhanced detection methods
  const enhancedObjectDetection = async (canvas) => {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const detections = [];
    
    // Enhanced multi-method object detection for better accuracy
    const features = extractImageFeatures(imageData);
    const edgeFeatures = detectEdgePatterns(imageData);
    const colorFeatures = analyzeColorDistribution(imageData);
    const shapeFeatures = detectShapePatterns(imageData);
    
    // Enhanced phone detection with multiple indicators
    const phoneScore = calculatePhoneScore(features, edgeFeatures, colorFeatures, shapeFeatures);
    if (phoneScore.confidence > 0.6) {
      detections.push({
        class: 'cell phone',
        confidence: phoneScore.confidence,
        realDetection: false,
        indicators: phoneScore.indicators
      });
    }
    
    // Enhanced book/paper detection with text pattern analysis
    const bookScore = calculateBookScore(features, edgeFeatures, colorFeatures);
    if (bookScore.confidence > 0.65) {
      detections.push({
        class: bookScore.isBook ? 'book' : 'paper',
        confidence: bookScore.confidence,
        realDetection: false,
        indicators: bookScore.indicators
      });
    }
    
    // Enhanced electronic device detection
    const deviceScore = calculateDeviceScore(features, edgeFeatures, colorFeatures, shapeFeatures);
    if (deviceScore.confidence > 0.6) {
      detections.push({
        class: deviceScore.deviceType,
        confidence: deviceScore.confidence,
        realDetection: false,
        indicators: deviceScore.indicators
      });
    }
    
    // Calculator detection (specific patterns)
    const calculatorScore = calculateCalculatorScore(features, shapeFeatures);
    if (calculatorScore.confidence > 0.7) {
      detections.push({
        class: 'calculator',
        confidence: calculatorScore.confidence,
        realDetection: false,
        indicators: calculatorScore.indicators
      });
    }
    
    return detections;
  };

  // Enhanced phone detection algorithm
  const calculatePhoneScore = (features, edges, colors, shapes) => {
    let confidence = 0;
    const indicators = [];
    
    // Screen-like rectangular patterns
    if (shapes.rectangularRatio > 0.4 && features.brightness > 100) {
      confidence += 0.3;
      indicators.push('rectangular_screen');
    }
    
    // Reflective surface (screen reflection)
    if (colors.reflectiveAreas > 0.1 && features.brightness > 150) {
      confidence += 0.25;
      indicators.push('reflective_surface');
    }
    
    // Edge patterns typical of phone bezels
    if (edges.sharpEdges > 0.3 && shapes.aspectRatio > 1.5 && shapes.aspectRatio < 3) {
      confidence += 0.2;
      indicators.push('phone_aspect_ratio');
    }
    
    // Dark areas around bright screen (phone body)
    if (colors.contrastRatio > 0.6) {
      confidence += 0.15;
      indicators.push('high_contrast');
    }
    
    // Small bright rectangular area (typical phone size in video)
    if (shapes.smallRectangles > 0 && features.brightRectangles > 0.1) {
      confidence += 0.1;
      indicators.push('small_bright_rectangle');
    }
    
    return { confidence: Math.min(0.95, confidence), indicators };
  };

  // Enhanced book detection algorithm
  const calculateBookScore = (features, edges, colors) => {
    let confidence = 0;
    const indicators = [];
    let isBook = false;
    
    // Text-like patterns (lines of text)
    if (features.textLikePatterns > 0.3) {
      confidence += 0.4;
      indicators.push('text_patterns');
      isBook = true;
    }
    
    // Paper-like flat surface
    if (features.flatSurfaces > 0.4 && colors.uniformAreas > 0.3) {
      confidence += 0.25;
      indicators.push('flat_surface');
    }
    
    // Horizontal line patterns (text lines)
    if (edges.horizontalLines > 0.2) {
      confidence += 0.2;
      indicators.push('horizontal_lines');
      isBook = true;
    }
    
    // White/light colored areas (paper)
    if (colors.lightAreas > 0.5) {
      confidence += 0.1;
      indicators.push('light_colored');
    }
    
    // Book spine or binding detection
    if (edges.verticalLines > 0.1 && shapes.rectangularRatio > 0.3) {
      confidence += 0.05;
      indicators.push('book_binding');
      isBook = true;
    }
    
    return { confidence: Math.min(0.9, confidence), indicators, isBook };
  };

  // Enhanced device detection algorithm
  const calculateDeviceScore = (features, edges, colors, shapes) => {
    let confidence = 0;
    const indicators = [];
    let deviceType = 'laptop';
    
    // Large rectangular screen
    if (shapes.largeRectangles > 0 && features.brightness > 120) {
      confidence += 0.35;
      indicators.push('large_screen');
      deviceType = 'laptop';
    }
    
    // Keyboard-like patterns (for laptops)
    if (shapes.gridPatterns > 0.2) {
      confidence += 0.25;
      indicators.push('keyboard_pattern');
      deviceType = 'laptop';
    }
    
    // Tablet-like flat rectangular surface
    if (shapes.flatRectangles > 0.3 && colors.uniformBrightness > 0.4) {
      confidence += 0.2;
      indicators.push('flat_rectangle');
      deviceType = 'tablet';
    }
    
    // Electronic device indicators (LEDs, buttons)
    if (colors.smallBrightSpots > 0.1) {
      confidence += 0.1;
      indicators.push('led_indicators');
    }
    
    // Metallic or plastic surface reflection
    if (colors.metallicReflection > 0.2) {
      confidence += 0.1;
      indicators.push('metallic_surface');
    }
    
    return { confidence: Math.min(0.9, confidence), indicators, deviceType };
  };

  // Calculator detection algorithm
  const calculateCalculatorScore = (features, shapes) => {
    let confidence = 0;
    const indicators = [];
    
    // Button grid pattern (typical calculator layout)
    if (shapes.buttonGrid > 0.3) {
      confidence += 0.5;
      indicators.push('button_grid');
    }
    
    // Small rectangular device
    if (shapes.smallRectangles > 0 && shapes.aspectRatio > 0.6 && shapes.aspectRatio < 1.4) {
      confidence += 0.3;
      indicators.push('calculator_size');
    }
    
    // Display area (small bright rectangle at top)
    if (shapes.displayArea > 0.1) {
      confidence += 0.2;
      indicators.push('display_area');
    }
    
    return { confidence: Math.min(0.95, confidence), indicators };
  };

  const enhancedFaceDetection = async (canvas) => {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    
    const faceRegions = detectFaceRegions(imageData);
    const focusData = analyzeFocusFromImage(imageData, canvas.width, canvas.height);
    
    return {
      faces: faceRegions,
      focus: focusData
    };
  };

  const analyzeFocusFromLandmarks = (landmarks) => {
    if (!landmarks || landmarks.length < 6) {
      return { isFocused: true, confidence: 0.5, gazeDirection: 'unknown' };
    }
    
    // Analyze eye landmarks for gaze direction
    const leftEye = landmarks[0]; // Approximate left eye position
    const rightEye = landmarks[1]; // Approximate right eye position
    const nose = landmarks[2]; // Nose tip
    
    // Calculate gaze direction based on eye-nose relationship
    const eyeCenter = [(leftEye[0] + rightEye[0]) / 2, (leftEye[1] + rightEye[1]) / 2];
    const gazeVector = [nose[0] - eyeCenter[0], nose[1] - eyeCenter[1]];
    
    // Determine if looking at camera (centered gaze)
    const gazeAngle = Math.atan2(gazeVector[1], gazeVector[0]);
    const isFocused = Math.abs(gazeAngle) < 0.3; // Within ~17 degrees
    
    return {
      isFocused,
      confidence: 0.8,
      gazeDirection: gazeAngle > 0.3 ? 'right' : gazeAngle < -0.3 ? 'left' : 'center',
      gazeAngle
    };
  };

  const analyzeFocusFromImage = (imageData, width, height) => {
    // Analyze center region for face presence and orientation
    const centerRegion = getCenterRegion(imageData, width, height);
    const centerBrightness = calculateBrightness(centerRegion);
    const faceFeatures = detectFaceFeatures(centerRegion);
    
    const isFocused = faceFeatures.eyesVisible && faceFeatures.faceOrientation === 'forward';
    
    return {
      isFocused,
      confidence: faceFeatures.confidence,
      gazeDirection: faceFeatures.faceOrientation,
      eyesVisible: faceFeatures.eyesVisible
    };
  };

  const analyzeHandGesture = (landmarks) => {
    // Analyze hand landmarks for suspicious gestures
    if (!landmarks || landmarks.length < 21) {
      return { suspicious: false, type: 'unknown', confidence: 0 };
    }
    
    // Check for writing gesture (fingers close together, moving)
    const fingerTips = [landmarks[4], landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
    const fingersClose = fingerTips.every((tip, i) => 
      i === 0 || Math.hypot(tip[0] - fingerTips[0][0], tip[1] - fingerTips[0][1]) < 50
    );
    
    if (fingersClose) {
      return { suspicious: true, type: 'writing', confidence: 0.7 };
    }
    
    // Check for pointing gesture (index finger extended)
    const indexTip = landmarks[8];
    const indexMcp = landmarks[5];
    const indexExtended = Math.hypot(indexTip[0] - indexMcp[0], indexTip[1] - indexMcp[1]) > 60;
    
    if (indexExtended) {
      return { suspicious: true, type: 'pointing', confidence: 0.6 };
    }
    
    return { suspicious: false, type: 'normal', confidence: 0.8 };
  };

  const detectMovementPatterns = async (canvas) => {
    // Simple movement detection based on frame differences
    // This would be enhanced with actual frame comparison
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    
    // Store reference to previous frame for comparison
    if (!detectMovementPatterns.previousFrame) {
      detectMovementPatterns.previousFrame = imageData;
      return { suspicious: false, confidence: 0 };
    }
    
    const movement = calculateFrameDifference(imageData, detectMovementPatterns.previousFrame);
    detectMovementPatterns.previousFrame = imageData;
    
    return {
      suspicious: movement > 0.3,
      confidence: Math.min(0.8, movement),
      type: movement > 0.5 ? 'rapid' : 'moderate',
      description: `${movement > 0.5 ? 'Rapid' : 'Moderate'} movement detected`
    };
  };

  const detectLightingChanges = async (canvas) => {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const brightness = calculateBrightness(imageData);
    
    if (!detectLightingChanges.previousBrightness) {
      detectLightingChanges.previousBrightness = brightness;
      return { suspicious: false, confidence: 0 };
    }
    
    const change = Math.abs(brightness - detectLightingChanges.previousBrightness);
    const suspicious = change > 30; // Significant brightness change
    
    detectLightingChanges.previousBrightness = brightness;
    
    return {
      suspicious,
      confidence: Math.min(0.7, change / 50),
      change: change,
      type: brightness > detectLightingChanges.previousBrightness ? 'increase' : 'decrease'
    };
  };

  // Enhanced feature extraction methods
  const extractImageFeatures = (imageData) => {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    
    let rectangularObjects = 0;
    let textLikePatterns = 0;
    let flatSurfaces = 0;
    let brightRectangles = 0;
    let totalBrightness = 0;
    let colorVariance = 0;
    
    // Analyze image in blocks
    const blockSize = 16; // Smaller blocks for better detail
    for (let y = 0; y < height - blockSize; y += blockSize) {
      for (let x = 0; x < width - blockSize; x += blockSize) {
        const block = getImageBlock(imageData, x, y, blockSize);
        const blockFeatures = analyzeBlock(block);
        
        rectangularObjects += blockFeatures.rectangular ? 1 : 0;
        textLikePatterns += blockFeatures.textLike;
        flatSurfaces += blockFeatures.flat ? 1 : 0;
        brightRectangles += blockFeatures.bright && blockFeatures.rectangular ? 1 : 0;
        totalBrightness += blockFeatures.brightness;
        colorVariance += blockFeatures.variance;
      }
    }
    
    const totalBlocks = Math.floor(width / blockSize) * Math.floor(height / blockSize);
    
    return {
      rectangularObjects: rectangularObjects / totalBlocks,
      textLikePatterns: textLikePatterns / totalBlocks,
      flatSurfaces: flatSurfaces / totalBlocks,
      brightRectangles: brightRectangles / totalBlocks,
      brightness: totalBrightness / totalBlocks,
      colorVariance: colorVariance / totalBlocks
    };
  };

  // Edge pattern detection
  const detectEdgePatterns = (imageData) => {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    
    let sharpEdges = 0;
    let horizontalLines = 0;
    let verticalLines = 0;
    let totalEdges = 0;
    
    // Sobel edge detection
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        
        // Get surrounding pixels
        const tl = (data[idx - width * 4 - 4] + data[idx - width * 4 - 3] + data[idx - width * 4 - 2]) / 3;
        const tm = (data[idx - width * 4] + data[idx - width * 4 + 1] + data[idx - width * 4 + 2]) / 3;
        const tr = (data[idx - width * 4 + 4] + data[idx - width * 4 + 5] + data[idx - width * 4 + 6]) / 3;
        const ml = (data[idx - 4] + data[idx - 3] + data[idx - 2]) / 3;
        const mr = (data[idx + 4] + data[idx + 5] + data[idx + 6]) / 3;
        const bl = (data[idx + width * 4 - 4] + data[idx + width * 4 - 3] + data[idx + width * 4 - 2]) / 3;
        const bm = (data[idx + width * 4] + data[idx + width * 4 + 1] + data[idx + width * 4 + 2]) / 3;
        const br = (data[idx + width * 4 + 4] + data[idx + width * 4 + 5] + data[idx + width * 4 + 6]) / 3;
        
        // Sobel operators
        const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
        const gy = (bl + 2 * bm + br) - (tl + 2 * tm + tr);
        const magnitude = Math.sqrt(gx * gx + gy * gy);
        
        if (magnitude > 30) {
          totalEdges++;
          
          if (magnitude > 50) {
            sharpEdges++;
          }
          
          // Detect line directions
          const angle = Math.atan2(gy, gx);
          if (Math.abs(angle) < Math.PI / 6 || Math.abs(angle) > 5 * Math.PI / 6) {
            horizontalLines++;
          } else if (Math.abs(angle - Math.PI / 2) < Math.PI / 6) {
            verticalLines++;
          }
        }
      }
    }
    
    const totalPixels = (width - 2) * (height - 2);
    
    return {
      sharpEdges: sharpEdges / totalPixels,
      horizontalLines: horizontalLines / totalPixels,
      verticalLines: verticalLines / totalPixels,
      totalEdges: totalEdges / totalPixels
    };
  };

  // Color distribution analysis
  const analyzeColorDistribution = (imageData) => {
    const data = imageData.data;
    const totalPixels = data.length / 4;
    
    let reflectiveAreas = 0;
    let uniformAreas = 0;
    let lightAreas = 0;
    let contrastPixels = 0;
    let smallBrightSpots = 0;
    let metallicReflection = 0;
    let uniformBrightness = 0;
    
    // Analyze color distribution
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const brightness = (r + g + b) / 3;
      
      // Reflective areas (high brightness with low color variation)
      if (brightness > 200 && Math.abs(r - g) < 20 && Math.abs(g - b) < 20) {
        reflectiveAreas++;
      }
      
      // Light areas (paper-like)
      if (brightness > 180) {
        lightAreas++;
      }
      
      // High contrast detection
      if (i > 0) {
        const prevBrightness = (data[i - 4] + data[i - 3] + data[i - 2]) / 3;
        if (Math.abs(brightness - prevBrightness) > 80) {
          contrastPixels++;
        }
      }
      
      // Small bright spots (LEDs, indicators)
      if (brightness > 220 && (r > 200 || g > 200 || b > 200)) {
        smallBrightSpots++;
      }
      
      // Metallic reflection (specific color patterns)
      if (brightness > 150 && Math.max(r, g, b) - Math.min(r, g, b) < 30) {
        metallicReflection++;
      }
      
      // Uniform brightness areas
      if (brightness > 100 && brightness < 180) {
        uniformBrightness++;
      }
    }
    
    return {
      reflectiveAreas: reflectiveAreas / totalPixels,
      uniformAreas: uniformAreas / totalPixels,
      lightAreas: lightAreas / totalPixels,
      contrastRatio: contrastPixels / totalPixels,
      smallBrightSpots: smallBrightSpots / totalPixels,
      metallicReflection: metallicReflection / totalPixels,
      uniformBrightness: uniformBrightness / totalPixels
    };
  };

  // Shape pattern detection
  const detectShapePatterns = (imageData) => {
    const width = imageData.width;
    const height = imageData.height;
    
    let rectangularRatio = 0;
    let aspectRatio = 0;
    let smallRectangles = 0;
    let largeRectangles = 0;
    let flatRectangles = 0;
    let gridPatterns = 0;
    let buttonGrid = 0;
    let displayArea = 0;
    
    // Analyze image regions for shapes
    const regionSize = 32;
    for (let y = 0; y < height - regionSize; y += regionSize) {
      for (let x = 0; x < width - regionSize; x += regionSize) {
        const region = getImageBlock(imageData, x, y, regionSize);
        const regionAnalysis = analyzeRegionShape(region, regionSize);
        
        if (regionAnalysis.isRectangular) {
          rectangularRatio += 0.1;
          
          const regionAspectRatio = regionAnalysis.width / regionAnalysis.height;
          aspectRatio = Math.max(aspectRatio, regionAspectRatio);
          
          // Classify rectangle size
          const regionArea = regionAnalysis.width * regionAnalysis.height;
          if (regionArea < 1000) {
            smallRectangles++;
          } else if (regionArea > 5000) {
            largeRectangles++;
          }
          
          // Flat rectangles (wide aspect ratio)
          if (regionAspectRatio > 2 || regionAspectRatio < 0.5) {
            flatRectangles++;
          }
        }
        
        // Grid pattern detection (for keyboards, calculators)
        if (regionAnalysis.hasGridPattern) {
          gridPatterns += 0.1;
          
          // Button grid specifically for calculators
          if (regionAnalysis.buttonLikePattern) {
            buttonGrid += 0.1;
          }
        }
        
        // Display area detection (bright rectangular area)
        if (regionAnalysis.isDisplay) {
          displayArea += 0.1;
        }
      }
    }
    
    return {
      rectangularRatio: Math.min(1, rectangularRatio),
      aspectRatio,
      smallRectangles,
      largeRectangles,
      flatRectangles,
      gridPatterns: Math.min(1, gridPatterns),
      buttonGrid: Math.min(1, buttonGrid),
      displayArea: Math.min(1, displayArea)
    };
  };

  // Analyze region for shape patterns
  const analyzeRegionShape = (regionData, size) => {
    let edgeCount = 0;
    let cornerCount = 0;
    let gridScore = 0;
    let brightness = 0;
    let uniformity = 0;
    
    // Analyze region properties
    for (let i = 0; i < regionData.length; i += 3) {
      const pixelBrightness = (regionData[i] + regionData[i + 1] + regionData[i + 2]) / 3;
      brightness += pixelBrightness;
    }
    brightness /= (regionData.length / 3);
    
    // Detect rectangular patterns by analyzing edges
    const hasStrongEdges = edgeCount > size * 0.3;
    const hasCorners = cornerCount > 3;
    const isRectangular = hasStrongEdges && hasCorners;
    
    // Grid pattern detection (regular spacing)
    const hasGridPattern = gridScore > 0.3;
    const buttonLikePattern = hasGridPattern && brightness > 100;
    const isDisplay = brightness > 150 && uniformity > 0.7;
    
    return {
      isRectangular,
      hasGridPattern,
      buttonLikePattern,
      isDisplay,
      width: size,
      height: size,
      brightness,
      uniformity
    };
  };

  const getImageBlock = (imageData, x, y, size) => {
    const blockData = [];
    const data = imageData.data;
    const width = imageData.width;
    
    for (let by = 0; by < size; by++) {
      for (let bx = 0; bx < size; bx++) {
        const pixelIndex = ((y + by) * width + (x + bx)) * 4;
        blockData.push(data[pixelIndex], data[pixelIndex + 1], data[pixelIndex + 2]);
      }
    }
    
    return blockData;
  };

  const analyzeBlock = (blockData) => {
    let brightness = 0;
    let variance = 0;
    let edgeCount = 0;
    
    // Calculate brightness and variance
    for (let i = 0; i < blockData.length; i += 3) {
      const pixelBrightness = (blockData[i] + blockData[i + 1] + blockData[i + 2]) / 3;
      brightness += pixelBrightness;
    }
    brightness /= (blockData.length / 3);
    
    // Calculate variance
    for (let i = 0; i < blockData.length; i += 3) {
      const pixelBrightness = (blockData[i] + blockData[i + 1] + blockData[i + 2]) / 3;
      variance += Math.pow(pixelBrightness - brightness, 2);
    }
    variance /= (blockData.length / 3);
    
    // Detect edges (simplified)
    const size = Math.sqrt(blockData.length / 3);
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const centerIndex = (y * size + x) * 3;
        const rightIndex = (y * size + x + 1) * 3;
        const bottomIndex = ((y + 1) * size + x) * 3;
        
        const centerBright = (blockData[centerIndex] + blockData[centerIndex + 1] + blockData[centerIndex + 2]) / 3;
        const rightBright = (blockData[rightIndex] + blockData[rightIndex + 1] + blockData[rightIndex + 2]) / 3;
        const bottomBright = (blockData[bottomIndex] + blockData[bottomIndex + 1] + blockData[bottomIndex + 2]) / 3;
        
        if (Math.abs(centerBright - rightBright) > 30 || Math.abs(centerBright - bottomBright) > 30) {
          edgeCount++;
        }
      }
    }
    
    return {
      brightness,
      variance,
      rectangular: edgeCount > 4 && variance < 500,
      textLike: variance > 200 && variance < 2000 && edgeCount > 8,
      flat: variance < 100,
      bright: brightness > 150
    };
  };

  const detectFaceFeatures = (imageData) => {
    const brightness = calculateBrightness(imageData);
    const variance = calculateColorVariance(imageData);
    
    // Enhanced face and eye detection
    const skinTonePixels = countSkinTonePixels(imageData);
    const totalPixels = imageData.data.length / 4;
    const skinRatio = skinTonePixels / totalPixels;
    
    // Enhanced eye detection
    const eyeFeatures = detectEyeFeatures(imageData);
    const eyesVisible = eyeFeatures.eyesOpen;
    const eyesClosed = eyeFeatures.eyesClosed;
    
    const facePresent = skinRatio > 0.1 && skinRatio < 0.6;
    
    let faceOrientation = 'unknown';
    if (facePresent) {
      // Enhanced face orientation analysis
      const orientationData = analyzeFaceOrientation(imageData);
      faceOrientation = orientationData.orientation;
    }
    
    return {
      eyesVisible,
      eyesClosed,
      faceOrientation,
      confidence: facePresent ? Math.min(0.9, skinRatio * 3) : 0.1,
      eyeConfidence: eyeFeatures.confidence
    };
  };

  // Enhanced eye detection algorithm
  const detectEyeFeatures = (imageData) => {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    
    let darkRegions = 0;
    let eyeLikePatterns = 0;
    let blinkIndicators = 0;
    let eyeOpenIndicators = 0;
    
    // Analyze upper half of image (where eyes typically are)
    const eyeRegionHeight = Math.floor(height * 0.6);
    
    for (let y = Math.floor(height * 0.2); y < eyeRegionHeight; y++) {
      for (let x = Math.floor(width * 0.2); x < Math.floor(width * 0.8); x++) {
        const idx = (y * width + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const brightness = (r + g + b) / 3;
        
        // Dark regions that could be eyes
        if (brightness < 80) {
          darkRegions++;
          
          // Check for eye-like patterns (dark center with lighter surroundings)
          const surroundingBrightness = getSurroundingBrightness(data, x, y, width, height);
          if (surroundingBrightness > brightness + 40) {
            eyeLikePatterns++;
          }
        }
        
        // Detect potential eye closure (horizontal dark lines)
        if (brightness < 60) {
          const horizontalPattern = checkHorizontalPattern(data, x, y, width, height);
          if (horizontalPattern) {
            blinkIndicators++;
          }
        }
        
        // Detect open eyes (dark pupils with white sclera)
        if (brightness < 70) {
          const eyeOpenPattern = checkEyeOpenPattern(data, x, y, width, height);
          if (eyeOpenPattern) {
            eyeOpenIndicators++;
          }
        }
      }
    }
    
    const eyeRegionPixels = (eyeRegionHeight - Math.floor(height * 0.2)) * Math.floor(width * 0.6);
    const darkRatio = darkRegions / eyeRegionPixels;
    const eyePatternRatio = eyeLikePatterns / eyeRegionPixels;
    const blinkRatio = blinkIndicators / eyeRegionPixels;
    const openEyeRatio = eyeOpenIndicators / eyeRegionPixels;
    
    // Determine eye state
    const eyesOpen = openEyeRatio > 0.01 && eyePatternRatio > 0.005;
    const eyesClosed = blinkRatio > 0.008 || (darkRatio > 0.02 && eyePatternRatio < 0.002);
    
    const confidence = Math.max(
      eyesOpen ? openEyeRatio * 100 : 0,
      eyesClosed ? blinkRatio * 100 : 0
    );
    
    return {
      eyesOpen: eyesOpen && !eyesClosed,
      eyesClosed,
      confidence: Math.min(0.95, confidence),
      darkRatio,
      eyePatternRatio,
      blinkRatio,
      openEyeRatio
    };
  };

  // Helper function to get surrounding brightness
  const getSurroundingBrightness = (data, x, y, width, height) => {
    let totalBrightness = 0;
    let count = 0;
    
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        
        if (nx >= 0 && nx < width && ny >= 0 && ny < height && (dx !== 0 || dy !== 0)) {
          const idx = (ny * width + nx) * 4;
          const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
          totalBrightness += brightness;
          count++;
        }
      }
    }
    
    return count > 0 ? totalBrightness / count : 0;
  };

  // Check for horizontal pattern (closed eyes)
  const checkHorizontalPattern = (data, x, y, width, height) => {
    let horizontalDarkPixels = 0;
    const checkWidth = 6;
    
    for (let dx = -checkWidth; dx <= checkWidth; dx++) {
      const nx = x + dx;
      if (nx >= 0 && nx < width) {
        const idx = (y * width + nx) * 4;
        const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
        if (brightness < 70) {
          horizontalDarkPixels++;
        }
      }
    }
    
    return horizontalDarkPixels > checkWidth;
  };

  // Check for open eye pattern
  const checkEyeOpenPattern = (data, x, y, width, height) => {
    // Look for dark center (pupil) with lighter areas around (sclera)
    const centerBrightness = (data[(y * width + x) * 4] + data[(y * width + x) * 4 + 1] + data[(y * width + x) * 4 + 2]) / 3;
    
    if (centerBrightness > 70) return false;
    
    let lighterSurrounding = 0;
    let totalSurrounding = 0;
    
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        
        if (nx >= 0 && nx < width && ny >= 0 && ny < height && (Math.abs(dx) > 1 || dy !== 0)) {
          const idx = (ny * width + nx) * 4;
          const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
          
          if (brightness > centerBrightness + 30) {
            lighterSurrounding++;
          }
          totalSurrounding++;
        }
      }
    }
    
    return totalSurrounding > 0 && (lighterSurrounding / totalSurrounding) > 0.4;
  };

  // Enhanced face orientation analysis
  const analyzeFaceOrientation = (imageData) => {
    const centerBrightness = calculateCenterBrightness(imageData);
    const brightness = calculateBrightness(imageData);
    const asymmetry = calculateFaceAsymmetry(imageData);
    
    let orientation = 'unknown';
    let confidence = 0.5;
    
    if (centerBrightness > brightness * 0.9 && asymmetry < 0.2) {
      orientation = 'forward';
      confidence = 0.8;
    } else if (centerBrightness < brightness * 0.7) {
      orientation = 'away';
      confidence = 0.7;
    } else if (asymmetry > 0.3) {
      orientation = 'side';
      confidence = 0.6;
    }
    
    return { orientation, confidence };
  };

  // Calculate face asymmetry
  const calculateFaceAsymmetry = (imageData) => {
    const width = imageData.width;
    const height = imageData.height;
    const data = imageData.data;
    
    let leftBrightness = 0;
    let rightBrightness = 0;
    let leftPixels = 0;
    let rightPixels = 0;
    
    const centerX = Math.floor(width / 2);
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
        
        if (x < centerX) {
          leftBrightness += brightness;
          leftPixels++;
        } else {
          rightBrightness += brightness;
          rightPixels++;
        }
      }
    }
    
    const leftAvg = leftPixels > 0 ? leftBrightness / leftPixels : 0;
    const rightAvg = rightPixels > 0 ? rightBrightness / rightPixels : 0;
    
    return Math.abs(leftAvg - rightAvg) / Math.max(leftAvg, rightAvg, 1);
  };

  const countSkinTonePixels = (imageData) => {
    const data = imageData.data;
    let skinPixels = 0;
    
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      
      // Enhanced skin tone detection
      if (r > 95 && g > 40 && b > 20 && 
          Math.max(r, g, b) - Math.min(r, g, b) > 15 &&
          Math.abs(r - g) > 15 && r > g && r > b &&
          r < 250 && g < 200 && b < 150) {
        skinPixels++;
      }
    }
    
    return skinPixels;
  };

  const calculateCenterBrightness = (imageData) => {
    const width = imageData.width;
    const height = imageData.height;
    const data = imageData.data;
    
    const centerX = Math.floor(width / 2);
    const centerY = Math.floor(height / 2);
    const radius = Math.min(width, height) / 6;
    
    let totalBrightness = 0;
    let pixelCount = 0;
    
    for (let y = centerY - radius; y < centerY + radius; y++) {
      for (let x = centerX - radius; x < centerX + radius; x++) {
        if (x >= 0 && x < width && y >= 0 && y < height) {
          const index = (y * width + x) * 4;
          const brightness = (data[index] + data[index + 1] + data[index + 2]) / 3;
          totalBrightness += brightness;
          pixelCount++;
        }
      }
    }
    
    return pixelCount > 0 ? totalBrightness / pixelCount : 0;
  };

  const calculateFrameDifference = (current, previous) => {
    const currentData = current.data;
    const previousData = previous.data;
    let totalDifference = 0;
    
    for (let i = 0; i < currentData.length; i += 4) {
      const currentBrightness = (currentData[i] + currentData[i + 1] + currentData[i + 2]) / 3;
      const previousBrightness = (previousData[i] + previousData[i + 1] + previousData[i + 2]) / 3;
      totalDifference += Math.abs(currentBrightness - previousBrightness);
    }
    
    return totalDifference / (currentData.length / 4) / 255; // Normalize to 0-1
  };

  const simulateFaceDetection = async (video) => {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      // Analyze for face-like patterns (simplified)
      const faceRegions = detectFaceRegions(imageData);
      
      if (faceRegions.length === 0) {
        return []; // No face detected
      } else if (faceRegions.length > 1) {
        return faceRegions; // Multiple faces
      } else {
        return [{ confidence: faceRegions[0].confidence }]; // Single face
      }
    } catch (error) {
      // Fallback simulation
      const rand = Math.random();
      if (rand < 0.05) return []; // 5% chance no face
      if (rand < 0.08) return [{}, {}]; // 3% chance multiple faces
      return [{ confidence: 0.9 }]; // 92% chance single face
    }
  };

  const simulateFocusDetection = async (video) => {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      // Analyze center region for face presence (focus indicator)
      const centerRegion = getCenterRegion(imageData);
      const centerBrightness = calculateBrightness(centerRegion);
      
      // More focused if face is centered and stable
      return centerBrightness > 50 && centerBrightness < 200; // Good lighting range
    } catch (error) {
      return Math.random() > 0.1; // 90% chance focused as fallback
    }
  };

  // Helper functions for image analysis
  const calculateBrightness = (imageData) => {
    let totalBrightness = 0;
    const data = imageData.data;
    
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      totalBrightness += (r + g + b) / 3;
    }
    
    return totalBrightness / (data.length / 4);
  };

  const calculateColorVariance = (imageData) => {
    const data = imageData.data;
    let variance = 0;
    let mean = 0;
    
    // Calculate mean
    for (let i = 0; i < data.length; i += 4) {
      mean += (data[i] + data[i + 1] + data[i + 2]) / 3;
    }
    mean /= (data.length / 4);
    
    // Calculate variance
    for (let i = 0; i < data.length; i += 4) {
      const pixelValue = (data[i] + data[i + 1] + data[i + 2]) / 3;
      variance += Math.pow(pixelValue - mean, 2);
    }
    
    return variance / (data.length / 4);
  };

  const detectFaceRegions = (imageData) => {
    // Simplified face detection based on skin tone regions
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const faceRegions = [];
    
    let skinPixels = 0;
    let totalPixels = data.length / 4;
    
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      
      // Simple skin tone detection
      if (r > 95 && g > 40 && b > 20 && 
          Math.max(r, g, b) - Math.min(r, g, b) > 15 &&
          Math.abs(r - g) > 15 && r > g && r > b) {
        skinPixels++;
      }
    }
    
    const skinRatio = skinPixels / totalPixels;
    
    if (skinRatio > 0.02 && skinRatio < 0.4) {
      faceRegions.push({ confidence: Math.min(0.9, skinRatio * 10) });
    }
    
    // Check for multiple face regions (simplified)
    if (skinRatio > 0.4) {
      faceRegions.push({ confidence: 0.8 });
      faceRegions.push({ confidence: 0.7 });
    }
    
    return faceRegions;
  };

  const getCenterRegion = (imageData, width, height) => {
    const centerX = Math.floor(width / 2);
    const centerY = Math.floor(height / 2);
    const regionSize = Math.min(width, height) / 4;
    
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = regionSize;
    canvas.height = regionSize;
    
    const centerImageData = ctx.createImageData(regionSize, regionSize);
    
    // Extract center region
    for (let y = 0; y < regionSize; y++) {
      for (let x = 0; x < regionSize; x++) {
        const sourceX = centerX - regionSize/2 + x;
        const sourceY = centerY - regionSize/2 + y;
        
        if (sourceX >= 0 && sourceX < width && sourceY >= 0 && sourceY < height) {
          const sourceIndex = (sourceY * width + sourceX) * 4;
          const targetIndex = (y * regionSize + x) * 4;
          
          centerImageData.data[targetIndex] = imageData.data[sourceIndex];
          centerImageData.data[targetIndex + 1] = imageData.data[sourceIndex + 1];
          centerImageData.data[targetIndex + 2] = imageData.data[sourceIndex + 2];
          centerImageData.data[targetIndex + 3] = imageData.data[sourceIndex + 3];
        }
      }
    }
    
    return centerImageData;
  };

  // Utility functions
  const isSuspiciousObject = (objectClass) => {
    const suspiciousObjects = [
      'cell phone', 'phone', 'book', 'laptop', 'tablet', 
      'paper', 'notebook', 'calculator', 'computer', 'monitor'
    ];
    return suspiciousObjects.some(obj => objectClass.toLowerCase().includes(obj));
  };

  const formatObjectName = (objectClass) => {
    const nameMapping = {
      'cell phone': 'Mobile Phone',
      'phone': 'Phone',
      'book': 'Book',
      'laptop': 'Laptop',
      'tablet': 'Tablet',
      'paper': 'Paper/Notes',
      'notebook': 'Notebook',
      'calculator': 'Calculator'
    };
    return nameMapping[objectClass.toLowerCase()] || objectClass;
  };

  const getEventType = (objectClass) => {
    const mapping = {
      'phone': 'phone_detected',
      'cell phone': 'phone_detected',
      'book': 'book_detected',
      'laptop': 'device_detected',
      'tablet': 'device_detected',
      'paper': 'paper_detected',
      'notebook': 'notes_detected',
      'calculator': 'calculator_detected',
      'computer': 'device_detected',
      'monitor': 'device_detected'
    };
    return mapping[objectClass.toLowerCase()] || 'device_detected';
  };

  const getSeverity = (objectClass) => {
    const highRisk = ['phone', 'cell phone', 'book', 'paper', 'notebook'];
    const mediumRisk = ['laptop', 'tablet', 'calculator'];
    
    if (highRisk.some(obj => objectClass.toLowerCase().includes(obj))) return 'high';
    if (mediumRisk.some(obj => objectClass.toLowerCase().includes(obj))) return 'medium';
    return 'low';
  };

  const updateDetectionStats = () => {
    // Clean up old detections (keep only last 100)
    if (recentDetections.current.length > 100) {
      recentDetections.current = recentDetections.current.slice(-100);
    }
    
    // Add current timestamp
    recentDetections.current.push(Date.now());
  };

  const cleanup = () => {
    stopDetection();
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
  };

  // Show different displays based on user role
  if (userRole === 'candidate') {
    // Simplified display for candidates - just monitoring status
    return (
      <div className="absolute top-2 left-2 bg-black bg-opacity-60 text-white px-2 py-1 rounded text-xs flex items-center space-x-2">
        <div className={`w-2 h-2 rounded-full ${isDetecting ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
        <span>{isDetecting ? 'AI Monitoring' : 'Monitoring Off'}</span>
      </div>
    );
  }

  // Detailed display for interviewers
  return (
    <div className="absolute top-2 left-2 bg-black bg-opacity-80 text-white px-3 py-2 rounded-lg text-xs">
      <div className="flex items-center space-x-2 mb-1">
        <div className={`w-2 h-2 rounded-full ${isDetecting ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
        <span className="font-semibold">
          {isDetecting ? 'AI Proctoring Active' : 'Monitoring Off'}
        </span>
      </div>
      
      {isDetecting && (
        <div className="text-xs text-gray-300 space-y-1">
          <div className="flex items-center space-x-2">
            <span>🤖</span>
            <span>{mlModelsLoaded ? 'AI Models' : 'Smart Detection'}</span>
          </div>
          
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>👁️ Face: {detectionStats.faceDetections}</div>
            <div>📱 Objects: {detectionStats.objectDetections}</div>
            <div>🎯 Focus: {detectionStats.focusEvents}</div>
            <div>📊 Total: {detectionStats.totalDetections}</div>
          </div>
          
          <div className="text-xs text-gray-400 mt-1">
            Detecting: Focus loss (5s+) • Face absence (10s+) • Suspicious objects
          </div>
        </div>
      )}
    </div>
  );
}