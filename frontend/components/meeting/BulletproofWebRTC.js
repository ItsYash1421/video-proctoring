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
    this.isStreamReady = false;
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
          sampleRate: 44100
        }
      };

      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.isStreamReady = true;
      
      console.log('✅ Local stream initialized with tracks:', 
        this.localStream.getTracks().map(t => `${t.kind}: ${t.enabled}`));
      
      // Process any pending operations
      this.processPendingOperations();
      
      return this.localStream;
    } catch (error) {
      console.error('❌ Failed to initialize local stream:', error);
      throw error;
    }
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
    console.log('🎯 initiateConnection called for:', socketId, 'Stream ready:', this.isStreamReady);
    
    // Validate socketId
    if (!socketId || typeof socketId !== 'string' || socketId.length < 10) {
      console.error('❌ Invalid socketId:', socketId);
      return;
    }
    
    if (!this.isStreamReady) {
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
      
      // Create and send offer
      const offer = await peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true
      });
      
      await peerConnection.setLocalDescription(offer);
      
      console.log('📤 Sending offer to:', socketId);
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
    
    if (!this.isStreamReady) {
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

      // Create and send answer
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      console.log('📤 Sending answer to:', from);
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
    
    if (!this.isStreamReady) {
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
    return this.isStreamReady && this.localStream;
  }

  // Toggle video
  toggleVideo() {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        console.log('📹 Video toggled:', videoTrack.enabled);
        return videoTrack.enabled;
      }
    }
    return false;
  }

  // Toggle audio
  toggleAudio() {
    if (this.localStream) {
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        console.log('🎤 Audio toggled:', audioTrack.enabled);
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