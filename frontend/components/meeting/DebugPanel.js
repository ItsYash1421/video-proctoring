import { useState, useEffect } from 'react';

export default function DebugPanel({ 
  participants, 
  connectionStatus, 
  remoteStreams, 
  user, 
  webrtcRef 
}) {
  const [isVisible, setIsVisible] = useState(false);
  const [debugInfo, setDebugInfo] = useState({});

  useEffect(() => {
    const interval = setInterval(() => {
      if (webrtcRef?.current) {
        try {
          const webrtc = webrtcRef.current;
          setDebugInfo({
            isStreamReady: (typeof webrtc.isStreamReady === 'function') ? webrtc.isStreamReady() : (webrtc.isStreamReady || false),
            peerConnectionsCount: webrtc.peerConnections?.size || 0,
            remoteStreamsCount: webrtc.remoteStreams?.size || 0,
            pendingOffersCount: webrtc.pendingOffers?.size || 0,
            connectionAttemptsCount: webrtc.connectionAttempts?.size || 0
          });
        } catch (error) {
          console.log('Debug panel error:', error);
          setDebugInfo({
            isStreamReady: false,
            peerConnectionsCount: 0,
            remoteStreamsCount: 0,
            pendingOffersCount: 0,
            connectionAttemptsCount: 0
          });
        }
      } else {
        setDebugInfo({
          isStreamReady: false,
          peerConnectionsCount: 0,
          remoteStreamsCount: 0,
          pendingOffersCount: 0,
          connectionAttemptsCount: 0
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [webrtcRef]);

  if (!isVisible) {
    return (
      <button
        onClick={() => setIsVisible(true)}
        className="fixed bottom-4 right-4 bg-blue-600 text-white px-3 py-1 rounded text-xs z-50"
      >
        Debug
      </button>
    );
  }

  const otherParticipants = participants.filter(p => p.userId !== user.userId);

  return (
    <div className="fixed bottom-4 right-4 bg-black bg-opacity-90 text-white p-4 rounded-lg text-xs max-w-sm z-50">
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-bold">Debug Panel</h3>
        <button
          onClick={() => setIsVisible(false)}
          className="text-gray-400 hover:text-white"
        >
          ×
        </button>
      </div>
      
      <div className="space-y-2">
        <div>
          <strong>User:</strong> {user.name} ({user.userId})
        </div>
        
        <div>
          <strong>Total Participants:</strong> {participants.length}
        </div>
        
        <div>
          <strong>Other Participants:</strong> {otherParticipants.length}
          {otherParticipants.map(p => (
            <div key={p.userId} className="ml-2 text-gray-300">
              • {p.name} ({p.socketId})
            </div>
          ))}
        </div>
        
        <div>
          <strong>Connection Status:</strong>
          {Array.from(connectionStatus.entries()).map(([socketId, status]) => (
            <div key={socketId} className="ml-2 text-gray-300">
              • {socketId}: {status}
            </div>
          ))}
        </div>
        
        <div>
          <strong>Remote Streams:</strong> {remoteStreams.size}
          {Array.from(remoteStreams.keys()).map(socketId => (
            <div key={socketId} className="ml-2 text-gray-300">
              • {socketId}
            </div>
          ))}
        </div>
        
        <div>
          <strong>WebRTC Debug:</strong>
          <div className="ml-2 text-gray-300">
            • WebRTC Instance: {webrtcRef?.current ? '✅' : '❌'}
            • Stream Ready: {debugInfo.isStreamReady ? '✅' : '❌'}
            • Peer Connections: {debugInfo.peerConnectionsCount}
            • Remote Streams: {debugInfo.remoteStreamsCount}
            • Pending Offers: {debugInfo.pendingOffersCount}
            • Connection Attempts: {debugInfo.connectionAttemptsCount}
          </div>
        </div>
        
        <button
          onClick={() => {
            if (webrtcRef?.current && typeof webrtcRef.current.initiateConnection === 'function') {
              console.log('🔍 Manual connection attempt to all participants');
              otherParticipants.forEach(p => {
                if (p.socketId) {
                  console.log('🔗 Manual connection to:', p.socketId);
                  try {
                    webrtcRef.current.initiateConnection(p.socketId);
                  } catch (error) {
                    console.error('Error initiating connection:', error);
                  }
                }
              });
            } else {
              console.log('WebRTC not ready or method not available');
            }
          }}
          className="bg-blue-600 hover:bg-blue-700 px-2 py-1 rounded text-xs w-full mb-2"
        >
          Force Connect All
        </button>
        
        <button
          onClick={() => {
            if (webrtcRef?.current && typeof webrtcRef.current.testAudioFunctionality === 'function') {
              webrtcRef.current.testAudioFunctionality();
            } else {
              console.log('Audio test not available');
            }
          }}
          className="bg-green-600 hover:bg-green-700 px-2 py-1 rounded text-xs w-full mb-2"
        >
          Test Audio
        </button>
        
        <button
          onClick={() => {
            if (webrtcRef?.current && typeof webrtcRef.current.forceEnableAllAudio === 'function') {
              webrtcRef.current.forceEnableAllAudio();
            } else {
              console.log('Force enable audio not available');
            }
          }}
          className="bg-yellow-600 hover:bg-yellow-700 px-2 py-1 rounded text-xs w-full mb-2"
        >
          Force Enable All Audio
        </button>
        
        <button
          onClick={() => {
            // Force audio context resume
            if (window.globalAudioContext && window.globalAudioContext.state === 'suspended') {
              window.globalAudioContext.resume().then(() => {
                console.log('✅ Audio context resumed manually');
              }).catch(err => {
                console.log('❌ Manual audio context resume failed:', err);
              });
            }
            
            // Try to play all audio elements
            const audioElements = document.querySelectorAll('audio[id^="remote-audio-"]');
            audioElements.forEach(audio => {
              audio.play().then(() => {
                console.log('✅ Manual audio play successful:', audio.id);
              }).catch(err => {
                console.log('❌ Manual audio play failed:', audio.id, err.message);
              });
            });
          }}
          className="bg-red-600 hover:bg-red-700 px-2 py-1 rounded text-xs w-full"
        >
          Force Audio Play
        </button>
      </div>
    </div>
  );
}