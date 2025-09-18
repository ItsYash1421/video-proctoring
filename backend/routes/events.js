const express = require('express');
const router = express.Router();
const Event = require('../models/Event');
const Session = require('../models/Session');

// Log new event
router.post('/', async (req, res) => {
    try {
        console.log('📨 Received detection event:', req.body);
        
        const event = new Event(req.body);
        await event.save();

        // Update integrity score
        await updateIntegrityScore(event.sessionId, event.eventType);

        console.log('✅ Event saved and integrity score updated');
        res.status(201).json(event);
    } catch (error) {
        console.error('❌ Error saving event:', error);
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
    try {
        const session = await Session.findOne({ sessionId });
        if (!session) {
            console.log('⚠️ Session not found for integrity score update:', sessionId);
            return;
        }

        const deductions = {
            'focus_lost': 5,
            'face_absent': 10,
            'multiple_faces': 20,
            'object_detected': 15, // Generic object detection
            'phone_detected': 15,
            'book_detected': 15,
            'notes_detected': 15,
            'device_detected': 15,
            'drowsiness_detected': 8,
            'audio_detected': 12
        };

        const deduction = deductions[eventType] || 5;
        const oldScore = session.integrityScore;
        session.integrityScore = Math.max(0, session.integrityScore - deduction);
        
        await session.save();
        
        console.log(`📊 Integrity score updated: ${oldScore} → ${session.integrityScore} (-${deduction} for ${eventType})`);
    } catch (error) {
        console.error('❌ Error updating integrity score:', error);
    }
}

module.exports = router;