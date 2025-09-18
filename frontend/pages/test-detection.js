import { useRef, useEffect, useState } from 'react';
import { Eye, EyeOff, Users, Smartphone, AlertTriangle, CheckCircle, Camera } from 'lucide-react';
import useDetectionEngine from '../components/DetectionEngine';

export default function TestDetection() {
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [events, setEvents] = useState([]);
  const [isVideoStarted, setIsVideoStarted] = useState(false);

  // Initialize detection engine
  const detectionEngine = useDetectionEngine({
    videoRef: videoRef,
    sessionId: 'test-session-123',
    userId: 'test-user-456',
    userRole: 'candidate'
  });

  // Start video stream
  const startVideo = async () => {
    try {
      console.log('🎥 Requesting camera access...');
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: false
      });
      
      console.log('✅ Camera access granted');
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        
        // Ensure video plays
        const playPromise = videoRef.current.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              console.log('✅ Video is playing');
              setIsVideoStarted(true);
            })
            .catch(error => {
              console.error('❌ Video play failed:', error);
              // Try again after a short delay
              setTimeout(() => {
                if (videoRef.current) {
                  videoRef.current.play().catch(() => {});
                }
              }, 100);
              setIsVideoStarted(true);
            });
        } else {
          setIsVideoStarted(true);
        }
      }
      
      console.log('📹 Video stream setup complete');
    } catch (error) {
      console.error('❌ Error starting video:', error);
      alert(`Camera error: ${error.message}`);
    }
  };

  // Stop video stream
  const stopVideo = () => {
    console.log('🛑 Stopping video stream...');
    if (stream) {
      stream.getTracks().forEach(track => {
        track.stop();
        console.log('🔴 Track stopped:', track.kind);
      });
      setStream(null);
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setIsVideoStarted(false);
    console.log('✅ Video stream stopped');
  };

  // Handle video stream setup
  useEffect(() => {
    if (stream && videoRef.current && !videoRef.current.srcObject) {
      console.log('🔗 Connecting stream to video element');
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Mock event handler for testing
  useEffect(() => {
    if (detectionEngine) {
      // Override the event callback to capture events locally
      const originalEngine = detectionEngine;
      
      // Add event listener for testing
      const handleEvent = (event) => {
        console.log('🧪 Test Event:', event);
        setEvents(prev => [...prev.slice(-9), { // Keep last 10 events
          ...event,
          id: Date.now(),
          timestamp: new Date().toLocaleTimeString()
        }]);
      };
      
      // This would normally be set in the engine, but for testing we'll simulate
      window.testEventHandler = handleEvent;
    }
  }, [detectionEngine]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  const status = detectionEngine?.getDetectionStatus();

  const getEventIcon = (type) => {
    switch (type) {
      case 'face_absent': return <EyeOff className="w-4 h-4 text-red-400" />;
      case 'multiple_faces': return <Users className="w-4 h-4 text-yellow-400" />;
      case 'focus_lost': return <AlertTriangle className="w-4 h-4 text-orange-400" />;
      case 'object_detected': return <Smartphone className="w-4 h-4 text-red-400" />;
      default: return <AlertTriangle className="w-4 h-4 text-gray-400" />;
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return 'bg-red-900 border-red-500';
      case 'high': return 'bg-red-800 border-red-400';
      case 'medium': return 'bg-yellow-800 border-yellow-400';
      case 'low': return 'bg-blue-800 border-blue-400';
      default: return 'bg-gray-800 border-gray-400';
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">AI Detection System Test</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Video Section */}
          <div className="space-y-4">
            <div className="bg-gray-800 rounded-lg p-4">
              <h2 className="text-xl font-semibold mb-4 flex items-center">
                <Camera className="w-5 h-5 mr-2" />
                Video Feed
              </h2>
              
              <div className="relative bg-gray-700 rounded-lg overflow-hidden aspect-video">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                  style={{ display: isVideoStarted && stream ? 'block' : 'none' }}
                  onLoadedMetadata={() => {
                    console.log('📹 Video metadata loaded');
                    if (videoRef.current) {
                      console.log(`📐 Video dimensions: ${videoRef.current.videoWidth}x${videoRef.current.videoHeight}`);
                    }
                  }}
                  onCanPlay={() => {
                    console.log('✅ Video can play');
                  }}
                  onPlay={() => {
                    console.log('▶️ Video started playing');
                  }}
                  onError={(e) => {
                    console.error('❌ Video error:', e);
                  }}
                />
                
                {(!isVideoStarted || !stream) && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <Camera className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-400">
                        {isVideoStarted ? 'Loading video...' : 'Click "Start Video" to begin testing'}
                      </p>
                    </div>
                  </div>
                )}
                
                {/* Debug info overlay */}
                {isVideoStarted && (
                  <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white text-xs p-2 rounded">
                    <div>Stream: {stream ? '✅' : '❌'}</div>
                    <div>Video: {videoRef.current?.videoWidth ? `${videoRef.current.videoWidth}x${videoRef.current.videoHeight}` : 'Loading...'}</div>
                    <div>Playing: {videoRef.current?.paused === false ? '✅' : '❌'}</div>
                  </div>
                )}
              </div>
              
              <div className="mt-4 flex space-x-4">
                {!isVideoStarted ? (
                  <button
                    onClick={startVideo}
                    className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-lg flex items-center space-x-2"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Start Video</span>
                  </button>
                ) : (
                  <button
                    onClick={stopVideo}
                    className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg"
                  >
                    Stop Video
                  </button>
                )}
              </div>
            </div>

            {/* Detection Status */}
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-4">Detection Status</h3>
              
              {status ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span>Models Loaded</span>
                    <div className="flex items-center space-x-2">
                      {status.modelsLoaded ? (
                        <CheckCircle className="w-4 h-4 text-green-400" />
                      ) : (
                        <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                      )}
                      <span className={status.modelsLoaded ? 'text-green-400' : 'text-yellow-400'}>
                        {status.modelsLoaded ? 'Ready' : `Loading... ${status.progress || 0}%`}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span>Detection Active</span>
                    <div className="flex items-center space-x-2">
                      <div className={`w-2 h-2 rounded-full ${status.isDetecting ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
                      <span className={status.isDetecting ? 'text-green-400' : 'text-red-400'}>
                        {status.isDetecting ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span>Face Detection</span>
                    <span className={status.faceAbsent ? 'text-red-400' : 'text-green-400'}>
                      {status.faceAbsent ? 'No Face' : 'Face Detected'}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span>Focus Status</span>
                    <span className={status.focusLost ? 'text-red-400' : 'text-green-400'}>
                      {status.focusLost ? 'Looking Away' : 'Focused'}
                    </span>
                  </div>
                  
                  {status.stats && (
                    <div className="mt-4 pt-4 border-t border-gray-700">
                      <h4 className="font-medium mb-2">Statistics</h4>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>Total Detections: {status.stats.totalDetections}</div>
                        <div>Face Detections: {status.stats.faceDetections}</div>
                        <div>Focus Events: {status.stats.focusEvents}</div>
                        <div>Object Detections: {status.stats.objectDetections}</div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-gray-400">Detection engine not initialized</p>
              )}
            </div>
          </div>

          {/* Events Section */}
          <div className="space-y-4">
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-4">Detection Events</h3>
              
              {events.length > 0 ? (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {events.map((event) => (
                    <div
                      key={event.id}
                      className={`p-3 rounded-lg border ${getSeverityColor(event.severity)}`}
                    >
                      <div className="flex items-start space-x-3">
                        {getEventIcon(event.type)}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <h4 className="text-sm font-medium text-white truncate">
                              {event.type.replace('_', ' ').toUpperCase()}
                            </h4>
                            <span className="text-xs text-gray-400 flex-shrink-0 ml-2">
                              {event.timestamp}
                            </span>
                          </div>
                          <p className="text-xs text-gray-300 mb-1">
                            {event.description}
                          </p>
                          <div className="flex items-center justify-between text-xs text-gray-400">
                            <span className={`px-2 py-1 rounded-full ${getSeverityColor(event.severity)}`}>
                              {event.severity}
                            </span>
                            {event.metadata?.confidence && (
                              <span>{Math.round(event.metadata.confidence * 100)}% confidence</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-gray-400 py-8">
                  <AlertTriangle className="w-8 h-8 mx-auto mb-3 opacity-50" />
                  <p>No events detected yet</p>
                  <p className="text-xs mt-1">Start video and try looking away or showing objects</p>
                </div>
              )}
            </div>

            {/* Test Instructions */}
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-4">Test Instructions</h3>
              <div className="space-y-2 text-sm text-gray-300">
                <p>• <strong>Face Detection:</strong> Move out of camera view for 10+ seconds</p>
                <p>• <strong>Focus Detection:</strong> Look away from screen for 5+ seconds</p>
                <p>• <strong>Multiple Faces:</strong> Have another person enter the frame</p>
                <p>• <strong>Object Detection:</strong> Show a phone, book, or electronic device</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}