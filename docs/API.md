# API Documentation

## Base URL
```
http://10.183.82.185:8000/api
```

## Endpoints

### Sessions

#### Create Session
```http
POST /sessions
Content-Type: application/json

{
  "candidateName": "John Doe",
  "candidateEmail": "john@example.com",
  "interviewerName": "Jane Smith"
}
```

**Response:**
```json
{
  "_id": "...",
  "sessionId": "uuid-here",
  "candidateName": "John Doe",
  "candidateEmail": "john@example.com",
  "interviewerName": "Jane Smith",
  "startTime": "2024-01-01T10:00:00.000Z",
  "status": "active",
  "integrityScore": 100
}
```

#### Get Session
```http
GET /sessions/:sessionId
```

#### Update Session
```http
PUT /sessions/:sessionId
Content-Type: application/json

{
  "status": "completed",
  "endTime": "2024-01-01T11:00:00.000Z"
}
```

#### End Session
```http
POST /sessions/:sessionId/end
```

#### Get All Sessions
```http
GET /sessions
```

### Events

#### Log Event
```http
POST /events
Content-Type: application/json

{
  "sessionId": "uuid-here",
  "eventType": "focus_lost",
  "duration": 5,
  "confidence": 0.85,
  "description": "Candidate not looking at screen",
  "severity": "medium"
}
```

#### Get Session Events
```http
GET /events/session/:sessionId
```

#### Get Events by Type
```http
GET /events/type/:eventType
```

### Reports

#### Get Report
```http
GET /reports/:sessionId
```

**Response:**
```json
{
  "sessionInfo": {
    "sessionId": "uuid-here",
    "candidateName": "John Doe",
    "duration": 60
  },
  "summary": {
    "totalEvents": 5,
    "integrityScore": 85,
    "focusLostCount": 2,
    "suspiciousItemsCount": 1
  },
  "eventBreakdown": {
    "focus_lost": 2,
    "phone_detected": 1
  },
  "suspiciousEvents": [...],
  "recommendation": "Good - Minor issues detected"
}
```

#### Download PDF Report
```http
GET /reports/:sessionId/pdf
```

## Event Types

- `focus_lost` - Candidate not looking at screen (>5 seconds)
- `face_absent` - No face detected (>10 seconds)
- `multiple_faces` - Multiple faces in frame
- `phone_detected` - Mobile phone detected
- `book_detected` - Book detected
- `notes_detected` - Notes/paper detected
- `device_detected` - Electronic device detected
- `drowsiness_detected` - Drowsiness detected (bonus)
- `audio_detected` - Background voices detected (bonus)

## Severity Levels

- `low` - Minor issue
- `medium` - Moderate concern
- `high` - Serious violation

## Integrity Score Deductions

- Focus lost: -5 points per incident
- Face absent: -10 points per incident
- Multiple faces: -20 points per incident
- Unauthorized items: -15 points per incident
- Drowsiness: -8 points per incident
- Audio detection: -12 points per incident