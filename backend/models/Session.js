const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true
  },
  meetCode: {
    type: String,
    required: true,
    unique: true,
    uppercase: true
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  interviewer: {
    name: {
      type: String,
      required: true
    },
    email: {
      type: String,
      required: true
    },
    id: {
      type: String,
      required: true
    }
  },
  candidate: {
    name: {
      type: String,
      default: ''
    },
    email: {
      type: String,
      default: ''
    },
    joinedAt: {
      type: Date
    },
    hasJoined: {
      type: Boolean,
      default: false
    }
  },
  scheduledTime: {
    type: Date,
    required: true
  },
  startTime: {
    type: Date
  },
  endTime: {
    type: Date
  },
  duration: {
    type: Number, // in minutes
    default: 0
  },
  status: {
    type: String,
    enum: ['scheduled', 'waiting', 'active', 'completed', 'cancelled'],
    default: 'scheduled'
  },
  settings: {
    recordingEnabled: {
      type: Boolean,
      default: true
    },
    proctoringEnabled: {
      type: Boolean,
      default: true
    },
    allowChat: {
      type: Boolean,
      default: true
    },
    maxDuration: {
      type: Number,
      default: 120 // minutes
    }
  },
  participants: [{
    userId: String,
    name: String,
    role: {
      type: String,
      enum: ['interviewer', 'candidate']
    },
    joinedAt: Date,
    leftAt: Date,
    isActive: {
      type: Boolean,
      default: false
    }
  }],
  integrityScore: {
    type: Number,
    default: 100
  },
  videoRecordings: [{
    userId: String,
    filePath: String,
    startTime: Date,
    endTime: Date
  }]
}, {
  timestamps: true
});

// Static method to generate unique meet code
sessionSchema.statics.generateUniqueMeetCode = async function() {
  let meetCode;
  let isUnique = false;
  let attempts = 0;
  
  while (!isUnique && attempts < 10) {
    meetCode = generateMeetCode();
    const existing = await this.findOne({ meetCode });
    if (!existing) {
      isUnique = true;
    }
    attempts++;
  }
  
  if (!isUnique) {
    throw new Error('Failed to generate unique meet code');
  }
  
  return meetCode;
};

function generateMeetCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    if (i < 2) result += '-';
  }
  return result;
}

module.exports = mongoose.model('Session', sessionSchema);