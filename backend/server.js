const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { createServer } = require('http');
const { Server } = require('socket.io');
require('dotenv').config();
const config = require('../config');

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: config.getAllowedOrigins(),
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Middleware
app.use(cors({
  origin: config.getAllowedOrigins(),
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Routes
const { router: authRouter } = require('./routes/auth');
app.use('/api/auth', authRouter);
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api/events', require('./routes/events'));
app.use('/api/reports', require('./routes/reports'));

// Store active connections
const activeConnections = new Map();

// Socket.io for real-time communication
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // Join session room
  socket.on('join-session', (data) => {
    const { sessionId, userId, role, name } = data;
    console.log(`🚀 ${role} ${name} (${userId}) joining session: ${sessionId} with socket: ${socket.id}`);
    
    socket.join(sessionId);

    // Store connection info with media states
    activeConnections.set(socket.id, {
      sessionId,
      userId,
      role,
      name,
      audioEnabled: true,
      videoEnabled: true,
      joinedAt: new Date()
    });

    // Get current participants in the session (including the new joiner)
    const allSessionParticipants = Array.from(activeConnections.entries())
      .filter(([socketId, conn]) => conn.sessionId === sessionId)
      .map(([socketId, conn]) => ({
        ...conn,
        socketId
      }));

    // Send current participants to the new joiner (excluding themselves)
    const existingParticipants = allSessionParticipants.filter(p => p.socketId !== socket.id);
    socket.emit('session-participants', existingParticipants);
    console.log(`📋 Sent ${existingParticipants.length} existing participants to new joiner`);

    // Notify others in the session about the new participant
    socket.to(sessionId).emit('participant-joined', {
      userId,
      role,
      name,
      socketId: socket.id,
      audioEnabled: true,
      videoEnabled: true,
      joinedAt: new Date()
    });

    // Send updated participant list to all participants in the session
    setTimeout(() => {
      const updatedParticipants = Array.from(activeConnections.entries())
        .filter(([socketId, conn]) => conn.sessionId === sessionId)
        .map(([socketId, conn]) => ({
          ...conn,
          socketId
        }));
      
      io.to(sessionId).emit('participants-updated', updatedParticipants);
      console.log(`📋 Updated participant list sent to session ${sessionId}: ${updatedParticipants.length} participants`);
    }, 1000);

    console.log(`✅ ${role} ${name} successfully joined session: ${sessionId}`);
  });

  // Handle video/audio stream offers
  socket.on('stream-offer', (data) => {
    console.log(`Routing stream offer from ${socket.id} to ${data.to}`);
    socket.to(data.to).emit('stream-offer', {
      ...data,
      from: socket.id
    });
  });

  // Handle stream answers
  socket.on('stream-answer', (data) => {
    socket.to(data.to).emit('stream-answer', {
      ...data,
      from: socket.id
    });
  });

  // Handle ICE candidates
  socket.on('ice-candidate', (data) => {
    console.log(`Routing ICE candidate from ${socket.id} to ${data.to}`);
    socket.to(data.to).emit('ice-candidate', {
      ...data,
      from: socket.id
    });
  });

  // Detection events
  socket.on('detection-event', (data) => {
    // Broadcast to all clients in the session
    socket.to(data.sessionId).emit('real-time-alert', data);

    // Send specifically to interviewer
    const sessionConnections = Array.from(activeConnections.values())
      .filter(conn => conn.sessionId === data.sessionId && conn.role === 'interviewer');

    sessionConnections.forEach(conn => {
      const connectionSocket = Array.from(activeConnections.entries())
        .find(([id, connection]) => connection === conn)?.[0];
      if (connectionSocket) {
        io.to(connectionSocket).emit('proctoring-alert', data);
      }
    });
  });

  // Media toggle events
  socket.on('media-toggle', (data) => {
    console.log(`📡 Media toggle from ${socket.id}:`, data);
    
    // Update the connection's media state
    const connection = activeConnections.get(socket.id);
    if (connection) {
      if (data.type === 'audio') {
        connection.audioEnabled = data.enabled;
      } else if (data.type === 'video') {
        connection.videoEnabled = data.enabled;
      }
      console.log(`📡 Updated ${data.type} state for ${connection.name}: ${data.enabled}`);
    }
    
    // Broadcast to all other participants in the session
    socket.to(data.sessionId).emit('media-toggle', {
      ...data,
      socketId: socket.id,
      timestamp: new Date()
    });
  });

  // Chat messages
  socket.on('chat-message', (data) => {
    const connection = activeConnections.get(socket.id);
    if (connection) {
      io.to(data.sessionId).emit('chat-message', {
        ...data,
        from: {
          userId: connection.userId,
          name: connection.name,
          role: connection.role
        },
        timestamp: new Date()
      });
    }
  });

  // Screen sharing
  socket.on('screen-share-start', (data) => {
    socket.to(data.sessionId).emit('screen-share-start', {
      ...data,
      from: socket.id
    });
  });

  socket.on('screen-share-stop', (data) => {
    socket.to(data.sessionId).emit('screen-share-stop', {
      ...data,
      from: socket.id
    });
  });

  // Session control events
  socket.on('session-start', (data) => {
    io.to(data.sessionId).emit('session-started', {
      startedBy: activeConnections.get(socket.id),
      timestamp: new Date()
    });
  });

  socket.on('session-end', (data) => {
    io.to(data.sessionId).emit('session-ended', {
      endedBy: activeConnections.get(socket.id),
      timestamp: new Date()
    });
  });

  // Recording events
  socket.on('recording-start', (data) => {
    socket.to(data.sessionId).emit('recording-started', {
      startedBy: activeConnections.get(socket.id),
      timestamp: new Date()
    });
  });

  socket.on('recording-stop', (data) => {
    socket.to(data.sessionId).emit('recording-stopped', {
      stoppedBy: activeConnections.get(socket.id),
      timestamp: new Date()
    });
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    const connection = activeConnections.get(socket.id);
    if (connection) {
      // Notify others in the session
      socket.to(connection.sessionId).emit('participant-left', {
        userId: connection.userId,
        role: connection.role,
        name: connection.name,
        socketId: socket.id,
        leftAt: new Date()
      });

      console.log(`${connection.role} ${connection.name} left session: ${connection.sessionId}`);
      activeConnections.delete(socket.id);
    }
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || config.BACKEND_PORT;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});