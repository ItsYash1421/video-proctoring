import { useState, useEffect, useRef } from 'react';
import { Circle } from 'lucide-react';
import io from 'socket.io-client';
import VideoGrid from './VideoGrid';
import ChatPanel from './ChatPanel';
import ParticipantsPanel from './ParticipantsPanel';
import ProctoringPanel from './ProctoringPanel';
import MeetingControls from './MeetingControls';
import ConnectionStatus from './ConnectionStatus';
import DebugPanel from './DebugPanel';
import BulletproofWebRTC from './BulletproofWebRTC';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import config from '../../config';

export default function MeetingRoom({ session, user, userRole, onLeave }) {
  const [mediaSettings, setMediaSettings] = useState({
    video: true,
    audio: true,
    screenShare: false
  });
  const [participants, setParticipants] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [showChat, setShowChat] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showProctoring, setShowProctoring] = useState(userRole === 'interviewer');
  const [isRecording, setIsRecording] = useState(false);
  const [proctoringEvents, setProctoringEvents] = useState([]);
  const [stream, setStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState(new Map());
  const [connectionStatus, setConnectionStatus] = useState(new Map());

  const socketRef = useRef(null);
  const webrtcRef = useRef(null);
  const localVideoRef = useRef(null);

  useEffect(() => {
    initializeConnection();
    return () => {
      cleanup();
    };
  }, []);

  // Update local video when stream changes
  useEffect(() => {
    if (localVideoRef.current && stream) {
      console.log('🎥 Setting local video stream...');
      localVideoRef.current.srcObject = stream;
      
      const playPromise = localVideoRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => console.log('✅ Local video playing'))
          .catch(error => {
            console.log('⚠️ Local video play failed:', error.message);
            setTimeout(() => {
              if (localVideoRef.current?.srcObject) {
                localVideoRef.current.play().catch(() => {});
              }
            }, 100);
          });
      }
      
      // When stream is ready, connect to existing participants
      if (webrtcRef.current && participants.length > 0) {
        const otherParticipants = participants.filter(p => p.userId !== user.userId);
        if (otherParticipants.length > 0) {
          console.log('🔗 Stream ready, connecting to existing participants:', otherParticipants.length);
          setTimeout(() => {
            if (webrtcRef.current && typeof webrtcRef.current.connectToExistingParticipants === 'function') {
              webrtcRef.current.connectToExistingParticipants(otherParticipants);
            }
          }, 1000);
        }
      }
    }
  }, [stream, participants]);

  const initializeConnection = async () => {
    try {
      console.log('🚀 Initializing connection...');
      
      // Initialize socket
      socketRef.current = io(config.getSocketUrl());
      
      // Initialize WebRTC
      webrtcRef.current = new BulletproofWebRTC(
        socketRef.current,
        session.sessionId,
        user,
        userRole
      );
      
      console.log('✅ WebRTC instance created:', !!webrtcRef.current);
      
      // Set up WebRTC callbacks
      webrtcRef.current.onRemoteStreamAdded = (socketId, stream) => {
        console.log('✅ Remote stream added for:', socketId);
        setRemoteStreams(prev => {
          const newStreams = new Map(prev);
          newStreams.set(socketId, stream);
          return newStreams;
        });
      };
      
      webrtcRef.current.onRemoteStreamRemoved = (socketId) => {
        console.log('❌ Remote stream removed for:', socketId);
        setRemoteStreams(prev => {
          const newStreams = new Map(prev);
          newStreams.delete(socketId);
          return newStreams;
        });
      };
      
      webrtcRef.current.onConnectionStateChange = (socketId, state) => {
        console.log('🔗 Connection state changed:', socketId, state);
        setConnectionStatus(prev => {
          const newStatus = new Map(prev);
          newStatus.set(socketId, state);
          return newStatus;
        });
      };
      
      // Initialize local stream
      const localStream = await webrtcRef.current.initializeLocalStream();
      setStream(localStream);
      
      // Set up socket event listeners BEFORE joining session
      setupSocketListeners();
      
      // Join session
      console.log('🚀 Joining session:', session.sessionId);
      socketRef.current.emit('join-session', {
        sessionId: session.sessionId,
        userId: user.userId,
        role: userRole,
        name: user.name
      });
      
    } catch (error) {
      console.error('❌ Failed to initialize connection:', error);
      toast.error('Failed to initialize video connection');
    }
  };

  const setupSocketListeners = () => {
    // Session management
    socketRef.current.on('session-participants', (participants) => {
      console.log('📋 Received session participants:', participants.length);
      console.log('📋 Participants data:', participants.map(p => ({ name: p.name, socketId: p.socketId })));
      
      const formattedParticipants = participants.map(p => ({
        ...p,
        audioEnabled: p.audioEnabled !== undefined ? p.audioEnabled : true,
        videoEnabled: p.videoEnabled !== undefined ? p.videoEnabled : true
      }));
      
      setParticipants(formattedParticipants);
      
      // Notify WebRTC about existing participants
      if (webrtcRef.current) {
        const otherParticipants = participants.filter(p => p.userId !== user.userId);
        console.log('🔗 Connecting to existing participants:', otherParticipants.length);
        webrtcRef.current.connectToExistingParticipants(otherParticipants);
      }
    });

    socketRef.current.on('participant-joined', (participant) => {
      console.log('👤 Participant joined:', participant.name, 'socketId:', participant.socketId);
      console.log('👤 Full participant data:', participant);
      
      // Validate socketId
      if (!participant.socketId || typeof participant.socketId !== 'string') {
        console.error('❌ Invalid socketId for participant:', participant);
        return;
      }
      
      // Update participants list
      setParticipants(prev => {
        const exists = prev.find(p => p.userId === participant.userId);
        if (exists) return prev;
        return [...prev, { ...participant, audioEnabled: true, videoEnabled: true }];
      });
      
      // Notify WebRTC about new participant
      if (webrtcRef.current && participant.userId !== user.userId) {
        console.log('🔗 Initiating connection to new participant:', participant.socketId);
        setTimeout(() => {
          webrtcRef.current.initiateConnection(participant.socketId);
        }, 1500);
      }
      
      toast.success(`${participant.name} joined the meeting`);
    });

    socketRef.current.on('participant-left', (participant) => {
      console.log('👤 Participant left:', participant.name, participant.socketId);
      
      // Update participants list
      setParticipants(prev => prev.filter(p => p.userId !== participant.userId));
      
      // Notify WebRTC about participant leaving
      if (webrtcRef.current && participant.socketId) {
        webrtcRef.current.closeConnection(participant.socketId);
      }
      
      toast(`${participant.name} left the meeting`);
    });

    // Chat and other features
    socketRef.current.on('chat-message', (message) => {
      setChatMessages(prev => [...prev, message]);
    });

    socketRef.current.on('proctoring-alert', (event) => {
      if (userRole === 'interviewer') {
        setProctoringEvents(prev => [...prev, event]);
        toast.error(`Proctoring Alert: ${event.description}`);
      }
    });

    socketRef.current.on('recording-started', () => {
      setIsRecording(true);
      toast.success('Recording started');
    });

    socketRef.current.on('recording-stopped', () => {
      setIsRecording(false);
      toast('Recording stopped');
    });

    socketRef.current.on('media-toggle', (data) => {
      setParticipants(prev => prev.map(p =>
        p.userId === data.userId
          ? { ...p, [data.type + 'Enabled']: data.enabled }
          : p
      ));
    });

    socketRef.current.on('session-ended', () => {
      toast('Meeting has ended');
      setTimeout(() => onLeave(), 2000);
    });
  };



  const toggleVideo = () => {
    if (webrtcRef.current) {
      const newVideoState = webrtcRef.current.toggleVideo();
      setMediaSettings(prev => ({ ...prev, video: newVideoState }));
      
      console.log('📹 Video toggled:', newVideoState);
      
      // Emit to other participants
      socketRef.current.emit('media-toggle', {
        sessionId: session.sessionId,
        userId: user.userId,
        type: 'video',
        enabled: newVideoState
      });
    }
  };

  const toggleAudio = () => {
    if (webrtcRef.current) {
      const newAudioState = webrtcRef.current.toggleAudio();
      setMediaSettings(prev => ({ ...prev, audio: newAudioState }));
      
      console.log('🎤 Audio toggled:', newAudioState);
      
      // Emit to other participants
      socketRef.current.emit('media-toggle', {
        sessionId: session.sessionId,
        userId: user.userId,
        type: 'audio',
        enabled: newAudioState
      });
    }
  };

  const toggleScreenShare = async () => {
    try {
      if (!mediaSettings.screenShare) {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        });

        setScreenStream(screenStream);
        setMediaSettings(prev => ({ ...prev, screenShare: true }));

        socketRef.current.emit('screen-share-start', {
          sessionId: session.sessionId
        });

        // Handle screen share end
        screenStream.getVideoTracks()[0].onended = () => {
          stopScreenShare();
        };
      } else {
        stopScreenShare();
      }
    } catch (error) {
      console.error('Error sharing screen:', error);
      toast.error('Failed to share screen');
    }
  };

  const stopScreenShare = () => {
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
    }

    setMediaSettings(prev => ({ ...prev, screenShare: false }));

    socketRef.current.emit('screen-share-stop', {
      sessionId: session.sessionId
    });
  };

  const startRecording = async () => {
    try {
      if (userRole !== 'interviewer') {
        toast.error('Only interviewers can start recording');
        return;
      }

      await api.post(`/sessions/${session.sessionId}/start`);

      socketRef.current.emit('recording-start', {
        sessionId: session.sessionId
      });

      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
      toast.error('Failed to start recording');
    }
  };

  const stopRecording = () => {
    socketRef.current.emit('recording-stop', {
      sessionId: session.sessionId
    });

    setIsRecording(false);
  };

  const endMeeting = async () => {
    try {
      await api.post(`/sessions/${session.sessionId}/end`);

      socketRef.current.emit('session-end', {
        sessionId: session.sessionId
      });

      onLeave();
    } catch (error) {
      console.error('Error ending meeting:', error);
      toast.error('Failed to end meeting');
    }
  };

  const sendChatMessage = (message) => {
    socketRef.current.emit('chat-message', {
      sessionId: session.sessionId,
      message,
      timestamp: new Date()
    });
  };

  const cleanup = () => {
    console.log('🧹 Cleaning up meeting room...');
    
    // Cleanup WebRTC
    if (webrtcRef.current) {
      webrtcRef.current.cleanup();
      webrtcRef.current = null;
    }
    
    // Stop screen stream
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
    }
    
    // Disconnect socket
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    
    // Clear state
    setRemoteStreams(new Map());
    setConnectionStatus(new Map());
  };

  return (
    <div className="h-screen bg-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-gray-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h1 className="text-white font-semibold">{session.title}</h1>
          <span className="text-gray-400 text-sm">•</span>
          <span className="text-gray-400 text-sm">{session.meetCode}</span>
          {isRecording && (
            <div className="flex items-center space-x-2 bg-red-600 px-3 py-1 rounded-full">
              <Circle className="w-4 h-4 text-white fill-current" />
              <span className="text-white text-sm">Recording</span>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-4">
          <span className="text-gray-400 text-sm">
            {participants.length + 1} participant{participants.length !== 0 ? 's' : ''}
          </span>
          <ConnectionStatus 
            connectionStatus={connectionStatus}
            participants={participants.filter(p => p.userId !== user.userId)}
          />
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Video Area */}
        <div className="flex-1 relative">
          <VideoGrid
            localStream={stream}
            screenStream={screenStream}
            participants={participants}
            remoteStreams={remoteStreams}
            mediaSettings={mediaSettings}
            user={user}
            userRole={userRole}
            session={session}
            localVideoRef={localVideoRef}
          />
        </div>

        {/* Side Panels */}
        {(showChat || showParticipants || (showProctoring && userRole === 'interviewer')) && (
          <div className="w-80 bg-gray-800 border-l border-gray-700">
            {showChat && (
              <ChatPanel
                messages={chatMessages}
                onSendMessage={sendChatMessage}
                user={user}
                onClose={() => setShowChat(false)}
              />
            )}

            {showParticipants && (
              <ParticipantsPanel
                participants={[...participants, {
                  userId: user.userId,
                  name: user.name,
                  role: userRole,
                  isActive: true,
                  audioEnabled: mediaSettings.audio,
                  videoEnabled: mediaSettings.video
                }]}
                currentUser={user}
                onClose={() => setShowParticipants(false)}
              />
            )}

            {showProctoring && userRole === 'interviewer' && (
              <ProctoringPanel
                events={proctoringEvents}
                session={session}
                onClose={() => setShowProctoring(false)}
              />
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <MeetingControls
        mediaSettings={mediaSettings}
        userRole={userRole}
        isRecording={isRecording}
        showChat={showChat}
        showParticipants={showParticipants}
        showProctoring={showProctoring}
        onToggleVideo={toggleVideo}
        onToggleAudio={toggleAudio}
        onToggleScreenShare={toggleScreenShare}
        onToggleChat={() => setShowChat(!showChat)}
        onToggleParticipants={() => setShowParticipants(!showParticipants)}
        onToggleProctoring={() => setShowProctoring(!showProctoring)}
        onStartRecording={startRecording}
        onStopRecording={stopRecording}
        onEndMeeting={endMeeting}
        onLeave={onLeave}
      />
      
      {/* Debug Panel */}
      <DebugPanel
        participants={participants}
        connectionStatus={connectionStatus}
        remoteStreams={remoteStreams}
        user={user}
        webrtcRef={webrtcRef}
      />
    </div>
  );
}