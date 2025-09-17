const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true
  },
  eventType: {
    type: String,
    required: true,
    enum: [
      'focus_lost',
      'face_absent',
      'multiple_faces',
      'phone_detected',
      'book_detected',
      'notes_detected',
      'device_detected',
      'drowsiness_detected',
      'audio_detected'
    ]
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  duration: {
    type: Number, // in seconds
    default: 0
  },
  confidence: {
    type: Number, // detection confidence 0-1
    default: 0
  },
  description: {
    type: String
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  screenshot: {
    type: String // base64 or file path
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Event', eventSchema);