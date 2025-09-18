import { useRef, useEffect, useState } from 'react';
import { Video, VideoOff, Mic, MicOff, User, Monitor } from 'lucide-react';
import useDetectionEngine from '../DetectionEngine';
import DetectionStatus from './DetectionStatus';

export default function VideoGrid({ 
  localStream, 
  screenStream, 
  participants, 
  remoteStreams,
  mediaSettings, 
  user, 
  userRole,
  session,
  localVideoRef
}) {
  const screenVideoRef = useRef(null);
  const [layout, setLayout] = useState('grid');
  
  // Initialize AI detection for candidates
  const detectionEngine = useDetectionEngine({
    videoRef: userRole === 'candidate' ? localVideoRef : null,
    sessionId: session.sessionId,
    userId: user.userId,
    userRole: userRole
  });

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (screenVideoRef.current && screenStream) {
      screenVideoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  const getGridClass = () => {
    const totalParticipants = participants.length + 1;
    
    if (screenStream) {
      return 'grid-cols-1'; // Screen share takes full width
    }
    
    if (totalParticipants === 1) return 'grid-cols-1';
    if (totalParticipants === 2) return 'grid-cols-2';
    if (totalParticipants <= 4) return 'grid-cols-2';
    if (totalParticipants <= 6) return 'grid-cols-3';
    return 'grid-cols-4';
  };

  const VideoTile = ({ 
    stream, 
    name, 
    role, 
    isLocal = false, 
    isMuted = false, 
    isVideoOff = false,
    isScreenShare = false,
    participantId = null
  }) => {
    const videoRef = useRef(null);

    useEffect(() => {
      const videoElement = isLocal ? localVideoRef?.current : (isScreenShare ? screenVideoRef?.current : videoRef.current);
      
      if (videoElement && stream) {
        // Only set stream if it's actually different to prevent interruptions
        if (!videoElement.srcObject || videoElement.srcObject.id !== stream.id) {
          console.log(`Setting stream for ${isLocal ? 'local' : 'remote'} video:`, name);
          videoElement.srcObject = stream;
          
          // Ensure audio is enabled for remote streams
          if (!isLocal) {
            videoElement.muted = false;
            videoElement.volume = 1.0;
            
            // Enable all audio tracks
            stream.getAudioTracks().forEach(track => {
              track.enabled = true;
              console.log(`🔊 Audio track enabled for ${name}:`, track.enabled);
            });
            
            // Force audio context resume for better browser compatibility
            if (typeof window !== 'undefined' && window.AudioContext) {
              // Use existing audio context if available
              if (!window.globalAudioContext) {
                window.globalAudioContext = new (window.AudioContext || window.webkitAudioContext)();
              }
              
              if (window.globalAudioContext.state === 'suspended') {
                window.globalAudioContext.resume().then(() => {
                  console.log('🔊 Global audio context resumed for:', name);
                }).catch(err => {
                  console.log('⚠️ Audio context resume failed:', err);
                });
              }
            }
          }
          
          // Add better error handling for play()
          const playPromise = videoElement.play();
          if (playPromise !== undefined) {
            playPromise
              .then(() => {
                console.log(`✅ Video/Audio playing for: ${name}`);
                if (!isLocal) {
                  console.log(`🔊 Remote audio volume for ${name}:`, videoElement.volume);
                }
              })
              .catch(error => {
                console.log(`⚠️ Video play failed for ${name}:`, error.message);
                
                // Handle autoplay policy restrictions
                if (error.name === 'NotAllowedError') {
                  console.log('🔊 Autoplay blocked, will retry on user interaction');
                  
                  // Add click handler to enable audio on user interaction
                  const enableAudio = () => {
                    videoElement.play().then(() => {
                      console.log('✅ Audio enabled after user interaction');
                      document.removeEventListener('click', enableAudio);
                      document.removeEventListener('keydown', enableAudio);
                    }).catch(() => {});
                  };
                  
                  document.addEventListener('click', enableAudio, { once: true });
                  document.addEventListener('keydown', enableAudio, { once: true });
                } else {
                  // Retry after a short delay for other errors
                  setTimeout(() => {
                    if (videoElement.srcObject) {
                      videoElement.play().catch(() => {});
                    }
                  }, 100);
                }
              });
          }
        }
      }
    }, [stream, isVideoOff, isLocal, isScreenShare, name]);

    return (
      <div className={`relative bg-gray-800 rounded-lg overflow-hidden ${
        isScreenShare ? 'col-span-full aspect-video' : 'aspect-video'
      }`}>
        {stream && !isVideoOff ? (
          <video
            ref={isLocal ? localVideoRef : (isScreenShare ? screenVideoRef : videoRef)}
            autoPlay
            muted={isLocal} // Only mute local video to prevent feedback, never mute remote audio
            playsInline
            volume={isLocal ? 0 : 1} // Ensure remote audio volume is at maximum
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-700">
            <div className="text-center">
              {isScreenShare ? (
                <Monitor className="w-16 h-16 text-gray-400 mx-auto mb-2" />
              ) : (
                <User className="w-16 h-16 text-gray-400 mx-auto mb-2" />
              )}
              <p className="text-gray-300 text-sm">{name}</p>
            </div>
          </div>
        )}
      
      {/* User info overlay */}
      <div className="absolute bottom-2 left-2 bg-black bg-opacity-60 text-white px-2 py-1 rounded text-sm flex items-center space-x-2">
        <span>{name} {isLocal && '(You)'}</span>
        {role && (
          <span className="text-xs bg-blue-600 px-1 rounded capitalize">
            {role}
          </span>
        )}
      </div>
      
      {/* Media status indicators */}
      <div className="absolute bottom-2 right-2 flex space-x-1">
        {!isMuted ? (
          <div className="bg-green-600 p-1 rounded">
            <Mic className="w-3 h-3 text-white" />
          </div>
        ) : (
          <div className="bg-red-600 p-1 rounded">
            <MicOff className="w-3 h-3 text-white" />
          </div>
        )}
        
        {!isVideoOff ? (
          <div className="bg-green-600 p-1 rounded">
            <Video className="w-3 h-3 text-white" />
          </div>
        ) : (
          <div className="bg-red-600 p-1 rounded">
            <VideoOff className="w-3 h-3 text-white" />
          </div>
        )}
      </div>

      {/* AI Detection Status for candidates */}
      {isLocal && userRole === 'candidate' && detectionEngine && (
        <DetectionStatus detectionEngine={detectionEngine} />
      )}
    </div>
    );
  };

  return (
    <div className="h-full p-2">
      {screenStream ? (
        // Screen share layout
        <div className="h-full flex flex-col space-y-4">
          {/* Main screen share */}
          <div className="flex-1">
            <VideoTile
              stream={screenStream}
              name="Screen Share"
              isScreenShare={true}
            />
          </div>
          
          {/* Participant thumbnails */}
          <div className="h-32 flex space-x-2 overflow-x-auto">
            <div className="flex-shrink-0 w-48">
              <VideoTile
                stream={localStream}
                name={user.name}
                role={userRole}
                isLocal={true}
                isMuted={!mediaSettings.audio}
                isVideoOff={!mediaSettings.video}
                participantId={user.userId}
              />
            </div>
            
            {participants
              .filter(participant => participant.userId !== user.userId)
              .map((participant) => (
                <div key={participant.userId} className="flex-shrink-0 w-48">
                  <VideoTile
                    stream={remoteStreams?.get(participant.socketId)}
                    name={participant.name}
                    role={participant.role}
                    isMuted={!participant.audioEnabled}
                    isVideoOff={!participant.videoEnabled}
                    participantId={participant.userId}
                  />
                </div>
              ))}
          </div>
        </div>
      ) : (
        // Grid layout
        <div className={`h-full grid ${getGridClass()} gap-4`}>
          {/* Local user */}
          <VideoTile
            stream={localStream}
            name={user.name}
            role={userRole}
            isLocal={true}
            isMuted={!mediaSettings.audio}
            isVideoOff={!mediaSettings.video}
            participantId={user.userId}
          />
          
          {/* Remote participants - filter out current user to avoid duplicates */}
          {participants
            .filter(participant => participant.userId !== user.userId)
            .map((participant) => (
              <VideoTile
                key={participant.userId}
                stream={remoteStreams?.get(participant.socketId)}
                name={participant.name}
                role={participant.role}
                isMuted={!participant.audioEnabled}
                isVideoOff={!participant.videoEnabled}
                participantId={participant.userId}
              />
            ))}
        </div>
      )}
    </div>
  );
}