import { useEffect, useState } from 'react';

export default function CameraDebug() {
  const [diagnostics, setDiagnostics] = useState({});
  const [testResults, setTestResults] = useState([]);

  const addResult = (test, result, details = '') => {
    setTestResults(prev => [...prev, { test, result, details, timestamp: new Date().toLocaleTimeString() }]);
  };

  const runDiagnostics = async () => {
    setTestResults([]);
    addResult('Starting diagnostics', 'info', 'Running comprehensive camera tests...');

    // Test 1: Check if getUserMedia is available
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      addResult('getUserMedia API', 'pass', 'API is available');
    } else {
      addResult('getUserMedia API', 'fail', 'API not available - browser not supported');
      return;
    }

    // Test 2: Check HTTPS/localhost
    const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    addResult('Secure Context', isSecure ? 'pass' : 'fail', 
      isSecure ? 'Running in secure context' : 'Camera requires HTTPS or localhost');

    // Test 3: Enumerate devices
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === 'videoinput');
      addResult('Video Devices', videoDevices.length > 0 ? 'pass' : 'fail', 
        `Found ${videoDevices.length} video device(s)`);
      
      videoDevices.forEach((device, index) => {
        addResult(`Device ${index + 1}`, 'info', `${device.label || 'Unknown Camera'} (${device.deviceId.substring(0, 8)}...)`);
      });
    } catch (error) {
      addResult('Device Enumeration', 'fail', error.message);
    }

    // Test 4: Request camera permission
    try {
      addResult('Camera Permission', 'info', 'Requesting camera access...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480 },
        audio: false 
      });
      
      addResult('Camera Permission', 'pass', 'Camera access granted');
      
      // Test 5: Check stream properties
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        const settings = videoTrack.getSettings();
        addResult('Video Track', 'pass', `${settings.width}x${settings.height} @ ${settings.frameRate}fps`);
        addResult('Track State', videoTrack.readyState === 'live' ? 'pass' : 'warn', 
          `State: ${videoTrack.readyState}`);
      }

      // Test 6: Create video element and test playback
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      
      try {
        await video.play();
        addResult('Video Playback', 'pass', 'Video element can play stream');
        
        // Wait for metadata
        await new Promise((resolve) => {
          video.onloadedmetadata = resolve;
          setTimeout(resolve, 2000); // Timeout after 2 seconds
        });
        
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          addResult('Video Dimensions', 'pass', `${video.videoWidth}x${video.videoHeight}`);
        } else {
          addResult('Video Dimensions', 'fail', 'No video dimensions available');
        }
        
      } catch (playError) {
        addResult('Video Playback', 'fail', `Play failed: ${playError.message}`);
      }

      // Cleanup
      stream.getTracks().forEach(track => track.stop());
      addResult('Cleanup', 'pass', 'Stream stopped successfully');
      
    } catch (error) {
      addResult('Camera Permission', 'fail', error.message);
      
      // Check specific error types
      if (error.name === 'NotAllowedError') {
        addResult('Permission Denied', 'fail', 'User denied camera access');
      } else if (error.name === 'NotFoundError') {
        addResult('No Camera', 'fail', 'No camera device found');
      } else if (error.name === 'NotReadableError') {
        addResult('Camera Busy', 'fail', 'Camera is being used by another application');
      } else if (error.name === 'OverconstrainedError') {
        addResult('Constraints Error', 'fail', 'Camera constraints cannot be satisfied');
      }
    }

    addResult('Diagnostics Complete', 'info', 'All tests finished');
  };

  useEffect(() => {
    // Collect basic diagnostics
    setDiagnostics({
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      cookieEnabled: navigator.cookieEnabled,
      onLine: navigator.onLine,
      protocol: location.protocol,
      hostname: location.hostname,
      port: location.port,
      pathname: location.pathname
    });
  }, []);

  const getResultColor = (result) => {
    switch (result) {
      case 'pass': return 'text-green-400';
      case 'fail': return 'text-red-400';
      case 'warn': return 'text-yellow-400';
      case 'info': return 'text-blue-400';
      default: return 'text-gray-400';
    }
  };

  const getResultIcon = (result) => {
    switch (result) {
      case 'pass': return '✅';
      case 'fail': return '❌';
      case 'warn': return '⚠️';
      case 'info': return 'ℹ️';
      default: return '•';
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Camera Diagnostics</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* System Info */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h2 className="text-xl font-semibold mb-4">System Information</h2>
            <div className="space-y-2 text-sm">
              {Object.entries(diagnostics).map(([key, value]) => (
                <div key={key} className="flex justify-between">
                  <span className="text-gray-400 capitalize">{key.replace(/([A-Z])/g, ' $1')}:</span>
                  <span className="text-blue-400 text-right max-w-xs truncate" title={value}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Test Controls */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h2 className="text-xl font-semibold mb-4">Diagnostic Tests</h2>
            <button
              onClick={runDiagnostics}
              className="w-full bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg transition-colors"
            >
              Run Camera Diagnostics
            </button>
            
            <div className="mt-4 text-sm text-gray-300">
              <p>This will test:</p>
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Browser API support</li>
                <li>Security context (HTTPS)</li>
                <li>Available camera devices</li>
                <li>Camera permissions</li>
                <li>Video stream creation</li>
                <li>Video element playback</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Test Results */}
        {testResults.length > 0 && (
          <div className="mt-6 bg-gray-800 rounded-lg p-4">
            <h2 className="text-xl font-semibold mb-4">Test Results</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {testResults.map((result, index) => (
                <div key={index} className="flex items-start space-x-3 text-sm">
                  <span className="flex-shrink-0 mt-0.5">
                    {getResultIcon(result.result)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{result.test}</span>
                      <span className="text-xs text-gray-400">{result.timestamp}</span>
                    </div>
                    {result.details && (
                      <p className={`text-xs mt-1 ${getResultColor(result.result)}`}>
                        {result.details}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Fixes */}
        <div className="mt-6 bg-gray-800 rounded-lg p-4">
          <h2 className="text-xl font-semibold mb-4">Common Issues & Fixes</h2>
          <div className="space-y-3 text-sm">
            <div>
              <h3 className="font-medium text-yellow-400">Camera not showing:</h3>
              <ul className="list-disc list-inside mt-1 text-gray-300 space-y-1">
                <li>Check if camera permissions are granted</li>
                <li>Ensure no other app is using the camera</li>
                <li>Try refreshing the page</li>
                <li>Check browser console for errors</li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-medium text-yellow-400">Permission denied:</h3>
              <ul className="list-disc list-inside mt-1 text-gray-300 space-y-1">
                <li>Click the camera icon in address bar</li>
                <li>Go to browser settings and allow camera access</li>
                <li>Make sure you're on HTTPS or localhost</li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-medium text-yellow-400">No camera found:</h3>
              <ul className="list-disc list-inside mt-1 text-gray-300 space-y-1">
                <li>Check if camera is properly connected</li>
                <li>Try a different browser</li>
                <li>Check camera drivers are installed</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}