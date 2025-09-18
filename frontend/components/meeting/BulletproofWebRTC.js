/**
 * Bulletproof WebRTC Implementation
 * Ensures reliable video streaming between participants
 */

class BulletproofWebRTC {
  constructor(socket, sessionId, user, userRole) {
    this.socket = socket;
    this.sessionId = sessionId;
    this.user = user;
    this.userRole = userRole;
    
    // Connection management
    this.peerConnections = new Map();
    this.localStream = null;
    this.remoteStreams = new Map();
    
    // Queue management for reliability
    this.pendingOffers = new Map();
    this.pendingAnswers = new Map();
    this.pendingIceCandidates = new Map();
    
    // State tracking
    this.streamReady = false;
    this.connectionAttempts = new Map();
    this.maxRetries = 3;
    
    // Monitoring and recovery
    this.connectionMonitor = null;
    this.streamMonitor = null;
    
    // Callbacks
    this.onRemoteStreamAdded = null;
    this.onRemoteStreamRemoved = null;
    this.onConnectionStateChange = null;
    
    this.setupSocketListeners();
    this.startMonitoring();
  }

  // Initialize local media stream
  async initializeLocalStream() {
    try {
      console.log('🎥 Initializing local stream...');
      
      const constraints = {
        video: {
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          frameRate: { ideal: 30, min: 15 }
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 48000,
          channelCount: 2,
          volume: 1.0
        }
      };

      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.streamReady = true;
      
      console.log('✅ Local stream initialized with tracks:', 
        this.localStream.getTracks().map(t => `${t.kind}: ${t.enabled}`));
      
      // Ensure audio tracks are properly configured
      this.localStream.getAudioTracks().forEach(track => {
        track.enabled = true;
        console.log('🔊 Local audio track configured:', track.label, track.enabled);
      });
      
      // Initialize audio context for better browser compatibility
      this.initializeAudioContext();
      
      // Process any pending operations
      this.processPendingOperations();
      
      return this.localStream;
    } catch (error) {
      console.error('❌ Failed to initialize local stream:', error);
      throw error;
    }
  }
  
  // Initialize audio context for better audio handling
  initializeAudioContext() {
    if (typeof window !== 'undefined' && window.AudioContext) {
      try {
        // Use global audio context to avoid conflicts
        if (!window.globalAudioContext) {
          window.globalAudioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        this.audioContext = window.globalAudioContext;
        
        if (this.audioContext.state === 'suspended') {
          // Resume audio context on user interaction
          const resumeAudio = () => {
            this.audioContext.resume().then(() => {
              console.log('🔊 Global audio context resumed');
              document.removeEventListener('click', resumeAudio);
              document.removeEventListener('keydown', resumeAudio);
            }).catch(err => {
              console.log('⚠️ Audio context resume failed:', err);
            });
          };
          
          document.addEventListener('click', resumeAudio, { once: true });
          document.addEventListener('keydown', resumeAudio, { once: true });
        }
      } catch (error) {
        console.log('⚠️ Audio context initialization failed:', error);
      }
    }
  }
  
  // Ensure remote audio playback with multiple methods
  ensureRemoteAudioPlayback(socketId, stream) {
    try {
      console.log('🔊 Setting up audio playback for:', socketId);
      
      // Method 1: Create dedicated audio element
      this.createDedicatedAudioElement(socketId, stream);
      
      // Method 2: Use Web Audio API for better control
      this.setupWebAudioAPI(socketId, stream);
      
      // Method 3: Force audio context resume
      this.forceAudioContextResume();
      
    } catch (error) {
      console.log('⚠️ Error ensuring remote audio playback:', error);
    }
  }
  
  // Method 1: Create dedicated audio element
  createDedicatedAudioElement(socketId, stream) {
    const audioElementId = `remote-audio-${socketId}`;
    let audioElement = document.getElementById(audioElementId);
    
    if (!audioElement) {
      audioElement = document.createElement('audio');
      audioElement.id = audioElementId;
      audioElement.autoplay = true;
      audioElement.muted = false;
      audioElement.volume = 1.0;
      audioElement.controls = false;
      audioElement.style.position = 'fixed';
      audioElement.style.top = '-1000px';
      audioElement.style.left = '-1000px';
      audioElement.style.width = '1px';
      audioElement.style.height = '1px';
      
      // Add event listeners for debugging
      audioElement.addEventListener('loadstart', () => console.log('🔊 Audio loadstart:', socketId));
      audioElement.addEventListener('canplay', () => console.log('🔊 Audio canplay:', socketId));
      audioElement.addEventListener('playing', () => console.log('🔊 Audio playing:', socketId));
      audioElement.addEventListener('error', (e) => console.log('❌ Audio error:', socketId, e));
      
      document.body.appendChild(audioElement);
      console.log('🔊 Created dedicated audio element for:', socketId);
    }
    
    // Set the stream
    audioElement.srcObject = stream;
    
    // Ensure audio tracks are enabled
    stream.getAudioTracks().forEach(track => {
      track.enabled = true;
      console.log('🔊 Audio track enabled:', socketId, track.label, 'readyState:', track.readyState);
    });
    
    // Force play with multiple attempts
    this.forceAudioPlay(audioElement, socketId);
  }
  
  // Method 2: Setup Web Audio API
  setupWebAudioAPI(socketId, stream) {
    try {
      if (!window.globalAudioContext) {
        window.globalAudioContext = new (window.AudioContext || window.webkitAudioContext)();
      }
      
      const audioContext = window.globalAudioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const gainNode = audioContext.createGain();
      
      // Set volume to maximum
      gainNode.gain.value = 1.0;
      
      // Connect to destination (speakers)
      source.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      console.log('🔊 Web Audio API setup complete for:', socketId);
      
      // Store reference for cleanup
      if (!this.webAudioNodes) {
        this.webAudioNodes = new Map();
      }
      this.webAudioNodes.set(socketId, { source, gainNode });
      
    } catch (error) {
      console.log('⚠️ Web Audio API setup failed:', error);
    }
  }
  
  // Method 3: Force audio context resume
  forceAudioContextResume() {
    if (window.globalAudioContext && window.globalAudioContext.state === 'suspended') {
      window.globalAudioContext.resume().then(() => {
        console.log('🔊 Audio context resumed successfully');
      }).catch(err => {
        console.log('⚠️ Audio context resume failed:', err);
      });
    }
  }
  
  // Force audio play with multiple attempts
  forceAudioPlay(audioElement, socketId) {
    let attempts = 0;
    const maxAttempts = 5;
    
    const tryPlay = () => {
      attempts++;
      console.log(`🔊 Attempting to play audio for ${socketId} (attempt ${attempts})`);
      
      // Ensure audio element properties are set correctly
      audioElement.muted = false;
      audioElement.volume = 1.0;
      audioElement.defaultMuted = false;
      
      const playPromise = audioElement.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            console.log('✅ Audio playing successfully for:', socketId);
            // Verify audio is actually playing
            setTimeout(() => {
              if (!audioElement.paused) {
                console.log('✅ Audio confirmed playing for:', socketId);
              } else {
                console.log('⚠️ Audio element paused unexpectedly for:', socketId);
                // Try to resume
                audioElement.play().catch(() => {});
              }
            }, 1000);
          })
          .catch(error => {
            console.log(`⚠️ Audio play attempt ${attempts} failed:`, error.message);
            
            if (attempts < maxAttempts) {
              // Retry after a short delay with different approach
              setTimeout(() => {
                // Try different audio element settings
                audioElement.load(); // Reload the audio element
                setTimeout(tryPlay, 500);
              }, 1000);
            } else {
              // Final attempt on user interaction
              console.log('🔊 Setting up user interaction handler for:', socketId);
              const enableAudio = () => {
                audioElement.muted = false;
                audioElement.volume = 1.0;
                audioElement.play().then(() => {
                  console.log('✅ Audio enabled after user interaction for:', socketId);
                }).catch(() => {
                  console.log('❌ Final audio attempt failed for:', socketId);
                });
                document.removeEventListener('click', enableAudio);
                document.removeEventListener('keydown', enableAudio);
                document.removeEventListener('touchstart', enableAudio);
              };
              
              document.addEventListener('click', enableAudio, { once: true });
              document.addEventListener('keydown', enableAudio, { once: true });
              document.addEventListener('touchstart', enableAudio, { once: true });
            }
          });
      }
    };
    
    // Start first attempt
    tryPlay();
  }

  // Setup socket event listeners
  setupSocketListeners() {
    this.socket.on('stream-offer', (data) => {
      console.log('📨 Received offer from:', data.from);
      this.handleOffer(data);
    });

    this.socket.on('stream-answer', (data) => {
      console.log('📨 Received answer from:', data.from);
      this.handleAnswer(data);
    });

    this.socket.on('ice-candidate', (data) => {
      console.log('📨 Received ICE candidate from:', data.from);
      this.handleIceCandidate(data);
    });

    // Note: participant-joined and participant-left are handled by MeetingRoom component
    // to avoid duplicate event handling
  }

  // Create peer connection with enhanced configuration
  createPeerConnection(socketId) {
    console.log('🔗 Creating peer connection for:', socketId);

    const configuration = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' }
      ],
      iceCandidatePoolSize: 10,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require'
    };

    const peerConnection = new RTCPeerConnection(configuration);
    
    // Enhanced connection monitoring
    peerConnection.onconnectionstatechange = () => {
      const state = peerConnection.connectionState;
      console.log(`🔗 Connection state with ${socketId}:`, state);
      
      if (this.onConnectionStateChange) {
        this.onConnectionStateChange(socketId, state);
      }
      
      if (state === 'failed' || state === 'disconnected') {
        console.log('🔄 Connection issues detected, attempting recovery...');
        this.recoverConnection(socketId);
      } else if (state === 'connected') {
        console.log('✅ Connection established with:', socketId);
        // Reset retry counter on successful connection
        this.connectionAttempts.delete(socketId);
      }
    };

    peerConnection.oniceconnectionstatechange = () => {
      const state = peerConnection.iceConnectionState;
      console.log(`🧊 ICE state with ${socketId}:`, state);
      
      if (state === 'failed') {
        console.log('🔄 ICE failed, restarting...');
        peerConnection.restartIce();
      }
    };

    // Handle incoming tracks
    peerConnection.ontrack = (event) => {
      console.log(`🎥 Received ${event.track.kind} track from:`, socketId);
      const [remoteStream] = event.streams;
      
      if (remoteStream) {
        console.log('✅ Remote stream received with tracks:', 
          remoteStream.getTracks().map(t => `${t.kind}: ${t.enabled}`));
        
        // Ensure audio tracks are not muted and properly configured
        remoteStream.getAudioTracks().forEach(track => {
          track.enabled = true;
          console.log('🔊 Remote audio track enabled for:', socketId, track.label, 'readyState:', track.readyState);
          
          // Add event listeners to track state changes
          track.addEventListener('ended', () => {
            console.log('⚠️ Audio track ended for:', socketId);
          });
          
          track.addEventListener('mute', () => {
            console.log('⚠️ Audio track muted for:', socketId);
          });
          
          track.addEventListener('unmute', () => {
            console.log('✅ Audio track unmuted for:', socketId);
          });
        });
        
        // Create audio element to ensure audio plays - with delay to ensure stream is ready
        setTimeout(() => {
          this.ensureRemoteAudioPlayback(socketId, remoteStream);
        }, 500);
        
        this.remoteStreams.set(socketId, remoteStream);
        
        if (this.onRemoteStreamAdded) {
          this.onRemoteStreamAdded(socketId, remoteStream);
        }
      }
    };

    // Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('📤 Sending ICE candidate to:', socketId);
        this.socket.emit('ice-candidate', {
          sessionId: this.sessionId,
          to: socketId,
          candidate: event.candidate
        });
      } else {
        console.log('🏁 ICE gathering complete for:', socketId);
      }
    };

    // Add local stream tracks
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        console.log(`➕ Adding ${track.kind} track to peer connection`);
        peerConnection.addTrack(track, this.localStream);
      });
    }

    this.peerConnections.set(socketId, peerConnection);
    return peerConnection;
  }

  // Initiate connection to a peer
  async initiateConnection(socketId) {
    console.log('🎯 initiateConnection called for:', socketId, 'Stream ready:', this.streamReady);
    
    // Validate socketId
    if (!socketId || typeof socketId !== 'string' || socketId.length < 10) {
      console.error('❌ Invalid socketId:', socketId);
      return;
    }
    
    if (!this.streamReady) {
      console.log('⏳ Stream not ready, queueing connection to:', socketId);
      return;
    }

    try {
      console.log('🚀 Initiating connection to:', socketId);
      
      // Check if connection already exists
      if (this.peerConnections.has(socketId)) {
        console.log('⚠️ Connection already exists for:', socketId);
        return;
      }

      const peerConnection = this.createPeerConnection(socketId);
      
      // Ensure we have audio and video tracks before creating offer
      const audioTracks = this.localStream.getAudioTracks();
      const videoTracks = this.localStream.getVideoTracks();
      
      console.log('🎵 Audio tracks available:', audioTracks.length, audioTracks.map(t => `${t.label}: ${t.enabled}`));
      console.log('🎥 Video tracks available:', videoTracks.length, videoTracks.map(t => `${t.label}: ${t.enabled}`));
      
      // Create and send offer with explicit audio/video requirements
      const offer = await peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
        voiceActivityDetection: false
      });
      
      await peerConnection.setLocalDescription(offer);
      
      console.log('📤 Sending offer to:', socketId, 'SDP contains audio:', offer.sdp.includes('m=audio'));
      this.socket.emit('stream-offer', {
        sessionId: this.sessionId,
        to: socketId,
        offer: offer
      });
      
    } catch (error) {
      console.error('❌ Error initiating connection:', error);
      this.retryConnection(socketId);
    }
  }

  // Handle incoming offer
  async handleOffer(data) {
    const { from, offer } = data;
    
    console.log('📨 Received offer from:', from, 'SDP contains audio:', offer.sdp.includes('m=audio'));
    
    if (!this.streamReady) {
      console.log('⏳ Stream not ready, queueing offer from:', from);
      this.pendingOffers.set(from, data);
      return;
    }

    try {
      console.log('📨 Processing offer from:', from);
      
      let peerConnection = this.peerConnections.get(from);
      if (!peerConnection) {
        peerConnection = this.createPeerConnection(from);
      }

      await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
      console.log('✅ Remote description set for offer from:', from);

      // Process pending ICE candidates
      await this.processPendingIceCandidates(from, peerConnection);

      // Ensure we have audio and video tracks before creating answer
      const audioTracks = this.localStream.getAudioTracks();
      const videoTracks = this.localStream.getVideoTracks();
      
      console.log('🎵 Audio tracks for answer:', audioTracks.length, audioTracks.map(t => `${t.label}: ${t.enabled}`));
      console.log('🎥 Video tracks for answer:', videoTracks.length, videoTracks.map(t => `${t.label}: ${t.enabled}`));

      // Create and send answer
      const answer = await peerConnection.createAnswer({
        voiceActivityDetection: false
      });
      await peerConnection.setLocalDescription(answer);

      console.log('📤 Sending answer to:', from, 'SDP contains audio:', answer.sdp.includes('m=audio'));
      this.socket.emit('stream-answer', {
        sessionId: this.sessionId,
        to: from,
        answer: answer
      });

    } catch (error) {
      console.error('❌ Error handling offer:', error);
      this.retryConnection(from);
    }
  }

  // Handle incoming answer
  async handleAnswer(data) {
    const { from, answer } = data;
    
    try {
      console.log('📨 Processing answer from:', from);
      
      const peerConnection = this.peerConnections.get(from);
      if (!peerConnection) {
        console.error('❌ No peer connection found for answer from:', from);
        return;
      }

      await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
      console.log('✅ Remote description set for answer from:', from);

      // Process pending ICE candidates
      await this.processPendingIceCandidates(from, peerConnection);

    } catch (error) {
      console.error('❌ Error handling answer:', error);
      this.retryConnection(from);
    }
  }

  // Handle ICE candidates
  async handleIceCandidate(data) {
    const { from, candidate } = data;
    
    try {
      const peerConnection = this.peerConnections.get(from);
      
      if (peerConnection && peerConnection.remoteDescription) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        console.log('✅ Added ICE candidate from:', from);
      } else {
        console.log('⏳ Queueing ICE candidate from:', from);
        if (!this.pendingIceCandidates.has(from)) {
          this.pendingIceCandidates.set(from, []);
        }
        this.pendingIceCandidates.get(from).push(candidate);
      }
    } catch (error) {
      console.error('❌ Error handling ICE candidate:', error);
    }
  }

  // Process pending ICE candidates
  async processPendingIceCandidates(socketId, peerConnection) {
    const candidates = this.pendingIceCandidates.get(socketId) || [];
    console.log(`🔄 Processing ${candidates.length} pending ICE candidates for:`, socketId);
    
    for (const candidate of candidates) {
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        console.log('✅ Added queued ICE candidate from:', socketId);
      } catch (error) {
        console.error('❌ Error adding queued ICE candidate:', error);
      }
    }
    
    this.pendingIceCandidates.delete(socketId);
  }

  // Process all pending operations when stream becomes ready
  processPendingOperations() {
    console.log('🔄 Processing pending operations...');
    
    // Process pending offers
    this.pendingOffers.forEach((data, socketId) => {
      console.log('🔄 Processing queued offer from:', socketId);
      this.handleOffer(data);
    });
    this.pendingOffers.clear();
    
    // Process pending answers
    this.pendingAnswers.forEach((data, socketId) => {
      console.log('🔄 Processing queued answer from:', socketId);
      this.handleAnswer(data);
    });
    this.pendingAnswers.clear();
    
    // Notify that stream is ready for new connections
    console.log('✅ Stream ready, can now initiate connections');
  }
  
  // Method to connect to existing participants
  connectToExistingParticipants(participants) {
    console.log('🔗 Connecting to existing participants:', participants.length);
    
    if (!this.streamReady) {
      console.log('⏳ Stream not ready for existing participants');
      return;
    }
    
    participants.forEach(participant => {
      if (participant.socketId && !this.peerConnections.has(participant.socketId)) {
        console.log('🔗 Connecting to existing participant:', participant.name, participant.socketId);
        setTimeout(() => {
          this.initiateConnection(participant.socketId);
        }, 1000 + Math.random() * 1000); // Add some randomization to avoid conflicts
      }
    });
  }

  // Retry connection with exponential backoff
  retryConnection(socketId) {
    const attempts = this.connectionAttempts.get(socketId) || 0;
    
    if (attempts >= this.maxRetries) {
      console.error('❌ Max retry attempts reached for:', socketId);
      return;
    }

    const delay = Math.pow(2, attempts) * 1000; // Exponential backoff
    console.log(`🔄 Retrying connection to ${socketId} in ${delay}ms (attempt ${attempts + 1})`);
    
    this.connectionAttempts.set(socketId, attempts + 1);
    
    setTimeout(() => {
      this.closeConnection(socketId);
      this.initiateConnection(socketId);
    }, delay);
  }

  // Recover failed connection
  recoverConnection(socketId) {
    console.log('🔧 Recovering connection for:', socketId);
    
    const peerConnection = this.peerConnections.get(socketId);
    if (peerConnection) {
      // Try ICE restart first
      if (peerConnection.connectionState === 'failed') {
        console.log('🔄 Attempting ICE restart for:', socketId);
        peerConnection.restartIce();
        
        // If ICE restart doesn't work, recreate connection
        setTimeout(() => {
          if (peerConnection.connectionState === 'failed') {
            console.log('🔄 ICE restart failed, recreating connection for:', socketId);
            this.closeConnection(socketId);
            this.initiateConnection(socketId);
          }
        }, 5000);
      }
    }
  }

  // Close connection
  closeConnection(socketId) {
    console.log('🔌 Closing connection for:', socketId);
    
    const peerConnection = this.peerConnections.get(socketId);
    if (peerConnection) {
      peerConnection.close();
      this.peerConnections.delete(socketId);
    }
    
    // Clean up dedicated audio element
    const audioElementId = `remote-audio-${socketId}`;
    const audioElement = document.getElementById(audioElementId);
    if (audioElement) {
      audioElement.srcObject = null;
      audioElement.remove();
      console.log('🔊 Removed dedicated audio element for:', socketId);
    }
    
    // Clean up Web Audio API nodes
    if (this.webAudioNodes && this.webAudioNodes.has(socketId)) {
      const { source, gainNode } = this.webAudioNodes.get(socketId);
      try {
        source.disconnect();
        gainNode.disconnect();
        console.log('🔊 Disconnected Web Audio API nodes for:', socketId);
      } catch (error) {
        console.log('⚠️ Error disconnecting Web Audio API nodes:', error);
      }
      this.webAudioNodes.delete(socketId);
    }
    
    // Clean up queues
    this.pendingOffers.delete(socketId);
    this.pendingAnswers.delete(socketId);
    this.pendingIceCandidates.delete(socketId);
    this.connectionAttempts.delete(socketId);
    
    // Remove remote stream
    if (this.remoteStreams.has(socketId)) {
      this.remoteStreams.delete(socketId);
      if (this.onRemoteStreamRemoved) {
        this.onRemoteStreamRemoved(socketId);
      }
    }
  }

  // Start monitoring connections
  startMonitoring() {
    // Connection health monitor
    this.connectionMonitor = setInterval(() => {
      this.peerConnections.forEach((peerConnection, socketId) => {
        const state = peerConnection.connectionState;
        
        if (state === 'disconnected' || state === 'failed') {
          console.log(`🔍 Monitor detected ${state} connection for:`, socketId);
          this.recoverConnection(socketId);
        }
      });
    }, 10000); // Check every 10 seconds

    // Stream monitor
    this.streamMonitor = setInterval(() => {
      if (this.localStream) {
        const videoTrack = this.localStream.getVideoTracks()[0];
        const audioTrack = this.localStream.getAudioTracks()[0];
        
        if (!videoTrack || videoTrack.readyState === 'ended') {
          console.log('🔍 Monitor detected ended video track, reinitializing...');
          this.reinitializeStream();
        }
        
        if (!audioTrack || audioTrack.readyState === 'ended') {
          console.log('🔍 Monitor detected ended audio track, reinitializing...');
          this.reinitializeStream();
        }
      }
    }, 5000); // Check every 5 seconds
  }

  // Reinitialize stream if it fails
  async reinitializeStream() {
    try {
      console.log('🔄 Reinitializing stream...');
      
      // Stop existing stream
      if (this.localStream) {
        this.localStream.getTracks().forEach(track => track.stop());
      }
      
      // Get new stream
      await this.initializeLocalStream();
      
      // Update all peer connections with new stream
      this.peerConnections.forEach((peerConnection, socketId) => {
        console.log('🔄 Updating peer connection with new stream:', socketId);
        
        // Remove old tracks
        peerConnection.getSenders().forEach(sender => {
          peerConnection.removeTrack(sender);
        });
        
        // Add new tracks
        this.localStream.getTracks().forEach(track => {
          peerConnection.addTrack(track, this.localStream);
        });
      });
      
    } catch (error) {
      console.error('❌ Error reinitializing stream:', error);
    }
  }

  // Get local stream
  getLocalStream() {
    return this.localStream;
  }

  // Get remote streams
  getRemoteStreams() {
    return this.remoteStreams;
  }

  // Check if stream is ready
  isStreamReady() {
    return this.streamReady && !!this.localStream;
  }
  
  // Get current media states
  getMediaStates() {
    if (!this.localStream) {
      return { video: false, audio: false };
    }
    
    const videoTrack = this.localStream.getVideoTracks()[0];
    const audioTrack = this.localStream.getAudioTracks()[0];
    
    return {
      video: videoTrack ? videoTrack.enabled : false,
      audio: audioTrack ? audioTrack.enabled : false
    };
  }
  
  // Test audio functionality
  testAudioFunctionality() {
    console.log('🧪 Testing audio functionality...');
    
    // Test local audio
    if (this.localStream) {
      const audioTracks = this.localStream.getAudioTracks();
      console.log('🎤 Local audio tracks:', audioTracks.length);
      audioTracks.forEach((track, index) => {
        console.log(`  Track ${index}: ${track.label}, enabled: ${track.enabled}, readyState: ${track.readyState}`);
      });
    }
    
    // Test remote audio
    console.log('🔊 Remote streams:', this.remoteStreams.size);
    this.remoteStreams.forEach((stream, socketId) => {
      const audioTracks = stream.getAudioTracks();
      console.log(`🔊 Remote audio tracks for ${socketId}:`, audioTracks.length);
      audioTracks.forEach((track, index) => {
        console.log(`  Track ${index}: ${track.label}, enabled: ${track.enabled}, readyState: ${track.readyState}`);
      });
      
      // Check dedicated audio element
      const audioElement = document.getElementById(`remote-audio-${socketId}`);
      if (audioElement) {
        console.log(`🔊 Audio element for ${socketId}: paused=${audioElement.paused}, volume=${audioElement.volume}, muted=${audioElement.muted}`);
        
        // Force audio element to play
        if (audioElement.paused) {
          console.log('🔊 Forcing audio element to play for:', socketId);
          audioElement.play().catch(err => console.log('⚠️ Force play failed:', err));
        }
      }
    });
    
    // Test audio context
    if (window.globalAudioContext) {
      console.log('🔊 Audio context state:', window.globalAudioContext.state);
      console.log('🔊 Audio context sample rate:', window.globalAudioContext.sampleRate);
      
      // Force resume audio context
      if (window.globalAudioContext.state === 'suspended') {
        console.log('🔊 Forcing audio context resume...');
        window.globalAudioContext.resume().then(() => {
          console.log('✅ Audio context resumed successfully');
        }).catch(err => {
          console.log('❌ Audio context resume failed:', err);
        });
      }
    }
    
    // Test Web Audio API nodes
    if (this.webAudioNodes) {
      console.log('🔊 Web Audio API nodes:', this.webAudioNodes.size);
      
      // Recreate Web Audio API connections for all remote streams
      this.remoteStreams.forEach((stream, socketId) => {
        console.log('🔊 Recreating Web Audio API for:', socketId);
        this.setupWebAudioAPI(socketId, stream);
      });
    }
    
    return {
      localAudioTracks: this.localStream ? this.localStream.getAudioTracks().length : 0,
      remoteStreams: this.remoteStreams.size,
      audioContextState: window.globalAudioContext ? window.globalAudioContext.state : 'none',
      webAudioNodes: this.webAudioNodes ? this.webAudioNodes.size : 0
    };
  }
  
  // Force enable all audio
  forceEnableAllAudio() {
    console.log('🔊 Force enabling all audio...');
    
    // Enable local audio
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach(track => {
        track.enabled = true;
        console.log('🎤 Local audio track enabled:', track.label);
      });
    }
    
    // Enable all remote audio
    this.remoteStreams.forEach((stream, socketId) => {
      stream.getAudioTracks().forEach(track => {
        track.enabled = true;
        console.log('🔊 Remote audio track enabled for:', socketId, track.label);
      });
      
      // Recreate audio elements and Web Audio API
      this.ensureRemoteAudioPlayback(socketId, stream);
    });
    
    // Force resume audio context
    this.forceAudioContextResume();
    
    console.log('✅ All audio force enabled');
  }

  // Toggle video
  toggleVideo() {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        console.log('📹 Video toggled:', videoTrack.enabled);
        
        // Update all peer connections with the new track state
        this.updateTrackForAllPeers(videoTrack);
        
        return videoTrack.enabled;
      }
    }
    return false;
  }
  
  // Update track for all peer connections
  updateTrackForAllPeers(track) {
    this.peerConnections.forEach((peerConnection, socketId) => {
      const sender = peerConnection.getSenders().find(s => 
        s.track && s.track.kind === track.kind
      );
      
      if (sender) {
        console.log(`🔄 Updating ${track.kind} track for peer:`, socketId, 'enabled:', track.enabled);
        // The track state is already updated, peer will receive the change automatically
      }
    });
  }

  // Toggle audio
  toggleAudio() {
    if (this.localStream) {
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        console.log('🎤 Audio toggled:', audioTrack.enabled);
        
        // Update all peer connections with the new track state
        this.updateTrackForAllPeers(audioTrack);
        
        return audioTrack.enabled;
      }
    }
    return false;
  }

  // Cleanup
  cleanup() {
    console.log('🧹 Cleaning up WebRTC...');
    
    // Clear monitors
    if (this.connectionMonitor) {
      clearInterval(this.connectionMonitor);
    }
    if (this.streamMonitor) {
      clearInterval(this.streamMonitor);
    }
    
    // Close audio context
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(err => {
        console.log('⚠️ Error closing audio context:', err);
      });
    }
    
    // Clean up Web Audio API nodes
    if (this.webAudioNodes) {
      this.webAudioNodes.forEach(({ source, gainNode }, socketId) => {
        try {
          source.disconnect();
          gainNode.disconnect();
          console.log('🔊 Disconnected Web Audio API nodes for:', socketId);
        } catch (error) {
          console.log('⚠️ Error disconnecting Web Audio API nodes:', error);
        }
      });
      this.webAudioNodes.clear();
    }
    
    // Close all connections
    this.peerConnections.forEach((peerConnection, socketId) => {
      this.closeConnection(socketId);
    });
    
    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
    }
    
    // Clear all maps
    this.peerConnections.clear();
    this.remoteStreams.clear();
    this.pendingOffers.clear();
    this.pendingAnswers.clear();
    this.pendingIceCandidates.clear();
    this.connectionAttempts.clear();
  }
}

export default BulletproofWebRTC;