import { useRef, useEffect, useState } from 'react';
import { Camera, Play, Square } from 'lucide-react';

export default function SimpleTest() {
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [isVideoStarted, setIsVideoStarted] = useState(false);
  const [error, setError] = useState(null);
  const [videoInfo, setVideoInfo] = useState(null);

  // Start video stream
  const startVideo = async () => {
    try {
      setError(null);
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
      console.log('📹 Stream tracks:', mediaStream.getTracks().map(t => `${t.kind}: ${t.label}`));
      
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        
        // Wait for metadata to load
        videoRef.current.onloadedmetadata = () => {
          console.log('📹 Video metadata loaded');
          setVideoInfo({
            width: videoRef.current.videoWidth,
            height: videoRef.current.videoHeight,
            readyState: videoRef.current.readyState
          });
        };
        
        // Try to play the video
        try {
          await videoRef.current.play();
          console.log('✅ Video is playing');
          setIsVideoStarted(true);
        } catch (playError) {
          console.error('❌ Video play failed:', playError);
          setError(`Video play failed: ${playError.message}`);
          setIsVideoStarted(true); // Still mark as started for debugging
        }
      }
      
    } catch (error) {
      console.error('❌ Error starting video:', error);
      setError(`Camera error: ${error.message}`);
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
    setVideoInfo(null);
    setError(null);
    console.log('✅ Video stream stopped');
  };

  // Update video info periodically
  useEffect(() => {
    if (isVideoStarted && videoRef.current) {
      const interval = setInterval(() => {
        setVideoInfo({
          width: videoRef.current.videoWidth,
          height: videoRef.current.videoHeight,
          readyState: videoRef.current.readyState,
          paused: videoRef.current.paused,
          currentTime: videoRef.current.currentTime.toFixed(1)
        });
      }, 1000);
      
      return () => clearInterval(interval);
    }
  }, [isVideoStarted]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Simple Video Test</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Video Section */}
          <div className="space-y-4">
            <div className="bg-gray-800 rounded-lg p-4">
              <h2 className="text-xl font-semibold mb-4 flex items-center">
                <Camera className="w-5 h-5 mr-2" />
                Video Feed
              </h2>
              
              <div className="relative bg-gray-700 rounded-lg overflow-hidden" style={{ aspectRatio: '4/3' }}>
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                  style={{ display: isVideoStarted ? 'block' : 'none' }}
                />
                
                {!isVideoStarted && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <Camera className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-400">Click "Start Video" to test camera</p>
                    </div>
                  </div>
                )}
                
                {/* Video overlay info */}
                {isVideoStarted && videoInfo && (
                  <div className="absolute top-2 left-2 bg-black bg-opacity-80 text-white text-xs p-2 rounded">
                    <div>📐 {videoInfo.width}x{videoInfo.height}</div>
                    <div>🎬 Ready: {videoInfo.readyState}</div>
                    <div>⏸️ Paused: {videoInfo.paused ? 'Yes' : 'No'}</div>
                    <div>⏱️ Time: {videoInfo.currentTime}s</div>
                  </div>
                )}
              </div>
              
              {/* Controls */}
              <div className="mt-4 flex space-x-4">
                {!isVideoStarted ? (
                  <button
                    onClick={startVideo}
                    className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
                  >
                    <Play className="w-4 h-4" />
                    <span>Start Video</span>
                  </button>
                ) : (
                  <button
                    onClick={stopVideo}
                    className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
                  >
                    <Square className="w-4 h-4" />
                    <span>Stop Video</span>
                  </button>
                )}
              </div>
              
              {/* Error display */}
              {error && (
                <div className="mt-4 p-3 bg-red-900 border border-red-500 rounded-lg">
                  <p className="text-red-200 text-sm">❌ {error}</p>
                </div>
              )}
            </div>
          </div>

          {/* Debug Info */}
          <div className="space-y-4">
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-4">Debug Information</h3>
              
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span>Camera Access:</span>
                  <span className={stream ? 'text-green-400' : 'text-red-400'}>
                    {stream ? '✅ Granted' : '❌ Not granted'}
                  </span>
                </div>
                
                <div className="flex justify-between">
                  <span>Video Element:</span>
                  <span className={videoRef.current ? 'text-green-400' : 'text-red-400'}>
                    {videoRef.current ? '✅ Ready' : '❌ Not ready'}
                  </span>
                </div>
                
                <div className="flex justify-between">
                  <span>Stream Connected:</span>
                  <span className={videoRef.current?.srcObject ? 'text-green-400' : 'text-red-400'}>
                    {videoRef.current?.srcObject ? '✅ Connected' : '❌ Not connected'}
                  </span>
                </div>
                
                {videoInfo && (
                  <>
                    <div className="flex justify-between">
                      <span>Video Dimensions:</span>
                      <span className="text-blue-400">{videoInfo.width}x{videoInfo.height}</span>
                    </div>
                    
                    <div className="flex justify-between">
                      <span>Ready State:</span>
                      <span className="text-blue-400">{videoInfo.readyState}/4</span>
                    </div>
                    
                    <div className="flex justify-between">
                      <span>Playing:</span>
                      <span className={!videoInfo.paused ? 'text-green-400' : 'text-red-400'}>
                        {!videoInfo.paused ? '✅ Yes' : '❌ No'}
                      </span>
                    </div>
                  </>
                )}
                
                {stream && (
                  <div className="mt-4 pt-4 border-t border-gray-700">
                    <h4 className="font-medium mb-2">Stream Tracks:</h4>
                    {stream.getTracks().map((track, index) => (
                      <div key={index} className="text-xs text-gray-300">
                        • {track.kind}: {track.label || 'Unknown'} 
                        ({track.readyState})
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Browser Info */}
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-4">Browser Support</h3>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>getUserMedia:</span>
                  <span className={navigator.mediaDevices?.getUserMedia ? 'text-green-400' : 'text-red-400'}>
                    {navigator.mediaDevices?.getUserMedia ? '✅ Supported' : '❌ Not supported'}
                  </span>
                </div>
                
                <div className="flex justify-between">
                  <span>HTTPS:</span>
                  <span className={location.protocol === 'https:' || location.hostname === 'localhost' ? 'text-green-400' : 'text-red-400'}>
                    {location.protocol === 'https:' || location.hostname === 'localhost' ? '✅ Secure' : '❌ Insecure'}
                  </span>
                </div>
                
                <div className="flex justify-between">
                  <span>User Agent:</span>
                  <span className="text-blue-400 text-xs truncate" title={navigator.userAgent}>
                    {navigator.userAgent.split(' ')[0]}
                  </span>
                </div>
              </div>
            </div>

            {/* Instructions */}
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-4">Instructions</h3>
              <div className="space-y-2 text-sm text-gray-300">
                <p>1. Click "Start Video" to request camera access</p>
                <p>2. Allow camera permissions when prompted</p>
                <p>3. You should see your video feed appear</p>
                <p>4. Check debug info if video doesn't appear</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}