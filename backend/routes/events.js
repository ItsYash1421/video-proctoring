const express = require('express');
const router = express.Router();
const Event = require('../models/Event');
const Session = require('../models/Session');

// Log new event
router.post('/', async (req, res) => {
  try {
    const event = new Event(req.body);
    await event.save();

    // Update integrity score
    await updateIntegrityScore(event.sessionId, event.eventType);

    res.status(201).json(event);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get events for a session
router.get('/session/:sessionId', async (req, res) => {
  try {
    const events = await Event.find({ sessionId: req.params.sessionId })
      .sort({ timestamp: 1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get events by type
router.get('/type/:eventType', async (req, res) => {
  try {
    const events = await Event.find({ eventType: req.params.eventType })
      .sort({ timestamp: -1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update integrity score based on event type
async function updateIntegrityScore(sessionId, eventType) {
  const session = await Session.findOne({ sessionId });
  if (!session) return;

  const deductions = {
    'focus_lost': 5,
    'face_absent': 10,
    'multiple_faces': 20,
    'phone_detected': 15,
    'book_detected': 15,
    'notes_detected': 15,
    'device_detected': 15,
    'drowsiness_detected': 8,
    'audio_detected': 12
  };

  const deduction = deductions[eventType] || 5;
  session.integrityScore = Math.max(0, session.integrityScore - deduction);
  await session.save();
}

module.exports = router;