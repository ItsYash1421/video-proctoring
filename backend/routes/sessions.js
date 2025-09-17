const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Session = require('../models/Session');
const { authenticateToken } = require('./auth');

// Create new session (Interviewer only)
router.post('/', authenticateToken, async (req, res) => {
  try {
    console.log('Session creation request:', {
      user: req.user,
      body: req.body
    });

    if (req.user.role !== 'interviewer') {
      return res.status(403).json({ error: 'Only interviewers can create sessions' });
    }

    const { title, description, scheduledTime, settings } = req.body;
    
    // Validate required fields
    if (!title || !scheduledTime) {
      return res.status(400).json({ error: 'Title and scheduled time are required' });
    }
    
    // Get user details from database to ensure we have the name
    const User = require('../models/User');
    const userDetails = await User.findOne({ userId: req.user.userId }).select('name email');
    
    if (!userDetails) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Generate unique meet code
    const meetCode = await Session.generateUniqueMeetCode();
    console.log('Generated meet code:', meetCode);
    
    const session = new Session({
      sessionId: uuidv4(),
      meetCode,
      title,
      description: description || '',
      scheduledTime: new Date(scheduledTime),
      interviewer: {
        name: userDetails.name,
        email: userDetails.email,
        id: req.user.userId
      },
      settings: {
        recordingEnabled: settings?.recordingEnabled ?? true,
        proctoringEnabled: settings?.proctoringEnabled ?? true,
        allowChat: settings?.allowChat ?? true,
        maxDuration: settings?.maxDuration ?? 120
      }
    });

    console.log('Creating session:', {
      sessionId: session.sessionId,
      title: session.title,
      interviewer: session.interviewer,
      meetCode: session.meetCode
    });
    
    await session.save();
    
    console.log('Session created successfully:', {
      id: session._id,
      sessionId: session.sessionId,
      meetCode: session.meetCode
    });
    res.status(201).json(session);
  } catch (error) {
    console.error('Session creation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Join session by meet code
router.post('/join/:meetCode', authenticateToken, async (req, res) => {
  try {
    const { meetCode } = req.params;
    const { candidateName, candidateEmail } = req.body;

    const session = await Session.findOne({ meetCode: meetCode.toUpperCase() });
    if (!session) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    // Check if session is available for joining
    if (session.status === 'completed' || session.status === 'cancelled') {
      return res.status(400).json({ error: 'Meeting has ended' });
    }

    // Add participant
    const participant = {
      userId: req.user.userId,
      name: candidateName || req.user.name,
      role: req.user.role,
      joinedAt: new Date(),
      isActive: true
    };

    // Update candidate info if joining as candidate
    if (req.user.role === 'candidate') {
      session.candidate = {
        name: candidateName || req.user.name,
        email: candidateEmail || req.user.email,
        joinedAt: new Date(),
        hasJoined: true
      };
    }

    // Add to participants if not already present
    const existingParticipant = session.participants.find(p => p.userId === req.user.userId);
    if (!existingParticipant) {
      session.participants.push(participant);
    } else {
      existingParticipant.isActive = true;
      existingParticipant.joinedAt = new Date();
    }

    // Update session status
    if (session.status === 'scheduled') {
      session.status = 'waiting';
    }

    await session.save();
    res.json({ message: 'Joined successfully', session });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start session (Interviewer only)
router.post('/:sessionId/start', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findOne({ sessionId: req.params.sessionId });
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    if (session.interviewer.id !== req.user.userId) {
      return res.status(403).json({ error: 'Only the interviewer can start the session' });
    }

    session.startTime = new Date();
    session.status = 'active';
    await session.save();

    res.json(session);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// End session
router.post('/:sessionId/end', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findOne({ sessionId: req.params.sessionId });
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Only interviewer or participant can end session
    const isParticipant = session.participants.some(p => p.userId === req.user.userId);
    if (session.interviewer.id !== req.user.userId && !isParticipant) {
      return res.status(403).json({ error: 'Unauthorized to end session' });
    }

    const endTime = new Date();
    const duration = session.startTime ? 
      Math.round((endTime - session.startTime) / (1000 * 60)) : 0;

    session.endTime = endTime;
    session.duration = duration;
    session.status = 'completed';
    
    // Mark all participants as inactive
    session.participants.forEach(p => {
      if (p.isActive) {
        p.isActive = false;
        p.leftAt = endTime;
      }
    });

    await session.save();
    res.json(session);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get session by ID or meet code
router.get('/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;
    let session;

    // Check if it's a meet code (format: XXXX-XXXX-XXXX)
    if (identifier.includes('-') && identifier.length === 14) {
      session = await Session.findOne({ meetCode: identifier.toUpperCase() });
    } else {
      session = await Session.findOne({ sessionId: identifier });
    }

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(session);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's sessions
router.get('/user/sessions', authenticateToken, async (req, res) => {
  try {
    let sessions;

    if (req.user.role === 'interviewer') {
      sessions = await Session.find({ 'interviewer.id': req.user.userId })
        .sort({ createdAt: -1 });
    } else {
      sessions = await Session.find({ 
        'participants.userId': req.user.userId 
      }).sort({ createdAt: -1 });
    }

    res.json(sessions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update session settings (Interviewer only)
router.put('/:sessionId/settings', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findOne({ sessionId: req.params.sessionId });
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    if (session.interviewer.id !== req.user.userId) {
      return res.status(403).json({ error: 'Only the interviewer can update settings' });
    }

    session.settings = { ...session.settings, ...req.body };
    await session.save();

    res.json(session);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Leave session
router.post('/:sessionId/leave', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findOne({ sessionId: req.params.sessionId });
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const participant = session.participants.find(p => p.userId === req.user.userId);
    if (participant) {
      participant.isActive = false;
      participant.leftAt = new Date();
    }

    await session.save();
    res.json({ message: 'Left session successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;