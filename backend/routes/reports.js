const express = require('express');
const router = express.Router();
const PDFDocument = require('pdfkit');
const Session = require('../models/Session');
const Event = require('../models/Event');

// Generate proctoring report
router.get('/:sessionId', async (req, res) => {
  try {
    const session = await Session.findOne({ sessionId: req.params.sessionId });
    const events = await Event.find({ sessionId: req.params.sessionId })
      .sort({ timestamp: 1 });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const report = generateReport(session, events);
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate PDF report
router.get('/:sessionId/pdf', async (req, res) => {
  try {
    const session = await Session.findOne({ sessionId: req.params.sessionId });
    const events = await Event.find({ sessionId: req.params.sessionId })
      .sort({ timestamp: 1 });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const doc = new PDFDocument();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=proctoring-report-${session.sessionId}.pdf`);
    
    doc.pipe(res);
    generatePDFReport(doc, session, events);
    doc.end();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

function generateReport(session, events) {
  const eventCounts = {};
  events.forEach(event => {
    eventCounts[event.eventType] = (eventCounts[event.eventType] || 0) + 1;
  });

  const suspiciousEvents = events.filter(event => 
    ['phone_detected', 'book_detected', 'notes_detected', 'device_detected', 'multiple_faces'].includes(event.eventType)
  );

  return {
    sessionInfo: {
      sessionId: session.sessionId,
      candidateName: session.candidateName,
      candidateEmail: session.candidateEmail,
      interviewerName: session.interviewerName,
      startTime: session.startTime,
      endTime: session.endTime,
      duration: session.duration
    },
    summary: {
      totalEvents: events.length,
      integrityScore: session.integrityScore,
      focusLostCount: eventCounts.focus_lost || 0,
      faceAbsentCount: eventCounts.face_absent || 0,
      suspiciousItemsCount: suspiciousEvents.length,
      multiplefacesCount: eventCounts.multiple_faces || 0
    },
    eventBreakdown: eventCounts,
    suspiciousEvents: suspiciousEvents.map(event => ({
      type: event.eventType,
      timestamp: event.timestamp,
      description: event.description,
      confidence: event.confidence
    })),
    recommendation: getRecommendation(session.integrityScore)
  };
}

function generatePDFReport(doc, session, events) {
  doc.fontSize(20).text('Proctoring Report', 50, 50);
  doc.fontSize(12);
  
  // Session Info
  doc.text(`Candidate: ${session.candidateName}`, 50, 100);
  doc.text(`Email: ${session.candidateEmail}`, 50, 120);
  doc.text(`Interviewer: ${session.interviewerName}`, 50, 140);
  doc.text(`Duration: ${session.duration} minutes`, 50, 160);
  doc.text(`Integrity Score: ${session.integrityScore}/100`, 50, 180);
  
  // Events summary
  doc.text('Event Summary:', 50, 220);
  const eventCounts = {};
  events.forEach(event => {
    eventCounts[event.eventType] = (eventCounts[event.eventType] || 0) + 1;
  });
  
  let yPos = 240;
  Object.entries(eventCounts).forEach(([type, count]) => {
    doc.text(`${type.replace('_', ' ')}: ${count}`, 70, yPos);
    yPos += 20;
  });
}

function getRecommendation(score) {
  if (score >= 90) return 'Excellent - No concerns detected';
  if (score >= 75) return 'Good - Minor issues detected';
  if (score >= 60) return 'Fair - Some concerns, review recommended';
  if (score >= 40) return 'Poor - Multiple violations detected';
  return 'Critical - Severe integrity issues detected';
}

module.exports = router;