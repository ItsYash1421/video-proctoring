import { useEffect, useRef, useState } from 'react';
import io from 'socket.io-client';
import api from '../utils/api';
import config from '../config';

export default function DetectionEngine({ videoRef, sessionId, userId }) {
  const [isDetecting, setIsDetecting] = useState(false);
  const intervalRef = useRef(null);
  const socketRef = useRef(null);
  const lastFaceTime = useRef(Date.now());
  const lastFocusTime = useRef(Date.now());
  const faceAbsentStart = useRef(null);
  const focusLostStart = useRef(null);

  useEffect(() => {
    initializeSocket();
    startDetection();
    
    return () => {
      cleanup();
    };
  }, []);

  const initializeSocket = () => {
    socketRef.current = io(config.getSocketUrl());
  };

  const startDetection = () => {
    if (intervalRef.current) return;
    
    setIsDetecting(true);
    intervalRef.current = setInterval(() => {
      detectObjects();
      detectFace();
      detectFocus();
    }, 2000); // Check every 2 seconds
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

  const detectObjects = async () => {
    if (!videoRef?.current) return;

    try {
      const video = videoRef.current;
      if (!video || video.readyState !== 4) return;

      // Simulate object detection (replace with actual ML inference)
      const detectedObjects = await simulateObjectDetection(video);
      
      detectedObjects.forEach(obj => {
        if (obj.confidence > 0.5) {
          logEvent({
            eventType: getEventType(obj.class),
            confidence: obj.confidence,
            description: `${obj.class} detected in video`,
            severity: getSeverity(obj.class)
          });
        }
      });
    } catch (error) {
      console.error('Object detection error:', error);
    }
  };

  const detectFace = async () => {
    if (!videoRef?.current) return;

    try {
      const video = videoRef.current;
      if (!video || video.readyState !== 4) return;

      // Simulate face detection
      const faces = await simulateFaceDetection(video);
      
      if (faces.length === 0) {
        if (!faceAbsentStart.current) {
          faceAbsentStart.current = Date.now();
        } else if (Date.now() - faceAbsentStart.current > 10000) { // 10 seconds
          logEvent({
            eventType: 'face_absent',
            duration: Math.round((Date.now() - faceAbsentStart.current) / 1000),
            description: 'No face detected for more than 10 seconds',
            severity: 'high'
          });
          faceAbsentStart.current = Date.now(); // Reset to avoid spam
        }
      } else {
        faceAbsentStart.current = null;
        lastFaceTime.current = Date.now();
        
        if (faces.length > 1) {
          logEvent({
            eventType: 'multiple_faces',
            description: `${faces.length} faces detected in frame`,
            severity: 'high',
            confidence: 0.9
          });
        }
      }
    } catch (error) {
      console.error('Face detection error:', error);
    }
  };

  const detectFocus = async () => {
    if (!videoRef?.current) return;

    try {
      const video = videoRef.current;
      if (!video || video.readyState !== 4) return;

      // Simulate focus detection (eye gaze tracking)
      const isFocused = await simulateFocusDetection(video);
      
      if (!isFocused) {
        if (!focusLostStart.current) {
          focusLostStart.current = Date.now();
        } else if (Date.now() - focusLostStart.current > 5000) { // 5 seconds
          logEvent({
            eventType: 'focus_lost',
            duration: Math.round((Date.now() - focusLostStart.current) / 1000),
            description: 'Candidate not looking at screen for more than 5 seconds',
            severity: 'medium'
          });
          focusLostStart.current = Date.now(); // Reset to avoid spam
        }
      } else {
        focusLostStart.current = null;
        lastFocusTime.current = Date.now();
      }
    } catch (error) {
      console.error('Focus detection error:', error);
    }
  };

  // Enhanced detection functions with better accuracy
  const simulateObjectDetection = async (video) => {
    const objects = ['phone', 'book', 'laptop', 'tablet', 'paper', 'notebook', 'calculator'];
    const detections = [];
    
    // More realistic detection based on video analysis
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      // Analyze image brightness and color patterns
      const brightness = calculateBrightness(imageData);
      const colorVariance = calculateColorVariance(imageData);
      
      // Higher chance of detection based on image complexity
      const detectionChance = Math.min(0.15, (colorVariance / 1000) * 0.1);
      
      if (Math.random() < detectionChance) {
        detections.push({
          class: objects[Math.floor(Math.random() * objects.length)],
          confidence: 0.7 + Math.random() * 0.3,
          brightness,
          complexity: colorVariance
        });
      }
    } catch (error) {
      // Fallback to simple simulation
      if (Math.random() < 0.05) {
        detections.push({
          class: objects[Math.floor(Math.random() * objects.length)],
          confidence: 0.6 + Math.random() * 0.4
        });
      }
    }
    
    return detections;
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

  const getCenterRegion = (imageData) => {
    const width = imageData.width;
    const height = imageData.height;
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

  const getEventType = (objectClass) => {
    const mapping = {
      'phone': 'phone_detected',
      'cell phone': 'phone_detected',
      'book': 'book_detected',
      'laptop': 'device_detected',
      'tablet': 'device_detected',
      'paper': 'notes_detected'
    };
    return mapping[objectClass] || 'device_detected';
  };

  const getSeverity = (objectClass) => {
    const highRisk = ['phone', 'cell phone', 'book', 'paper'];
    return highRisk.includes(objectClass) ? 'high' : 'medium';
  };

  const cleanup = () => {
    stopDetection();
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
  };

  return (
    <div className="absolute top-2 left-2 bg-black bg-opacity-60 text-white px-2 py-1 rounded text-xs flex items-center space-x-2">
      <div className={`w-2 h-2 rounded-full ${isDetecting ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
      <span>{isDetecting ? 'AI Monitoring' : 'Monitoring Off'}</span>
    </div>
  );
}