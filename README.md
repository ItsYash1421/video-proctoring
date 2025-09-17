# ProctorMeet - AI-Powered Video Interview Platform 🎯

A comprehensive role-based video proctoring system with Google Meet-like interface that detects focus and unauthorized objects during online interviews.

## 🌟 Features

### **Role-Based System**
- **Interviewer Dashboard**: Create, manage, and monitor interview sessions
- **Candidate Dashboard**: Join interviews using meet codes
- **Authentication**: Secure login/registration system

### **Google Meet-Like Interface**
- **Pre-join Screen**: Camera/microphone testing and device selection
- **Meeting Room**: HD video calls with screen sharing
- **Real-time Chat**: In-meeting messaging system
- **Participants Panel**: Live participant management

### **AI Proctoring (Candidate Monitoring)**
- **Focus Detection**: Monitors if candidate is looking at screen (>5 seconds)
- **Face Detection**: Detects face absence (>10 seconds) and multiple faces
- **Object Detection**: Identifies phones, books, notes, and electronic devices
- **Real-time Alerts**: Live notifications to interviewers
- **Integrity Scoring**: Automated scoring with deductions

### **Advanced Features**
- **Session Recording**: Video recording capabilities
- **Meet Codes**: Easy joining with 12-character codes (XXXX-XXXX-XXXX)
- **Comprehensive Reports**: Detailed integrity reports with PDF export
- **Real-time Communication**: Socket.io for live updates

## 🚀 Tech Stack

- **Frontend**: Next.js 14, React 18, Tailwind CSS
- **Backend**: Node.js, Express.js, Socket.io
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT with bcrypt
- **AI/ML**: TensorFlow.js (ready for real models)
- **Real-time**: Socket.io for live communication
- **UI Components**: Lucide React icons

## 📦 Project Structure

```
video-proctoring-system/
├── frontend/                    # Next.js Application (Port 8001)
│   ├── components/
│   │   ├── layouts/            # Dashboard layouts
│   │   ├── meeting/            # Meeting room components
│   │   ├── modals/             # Modal components
│   │   └── DetectionEngine.js  # AI proctoring engine
│   ├── hooks/
│   │   └── useAuth.js          # Authentication hook
│   ├── pages/
│   │   ├── auth/               # Login/Register pages
│   │   ├── dashboard/          # Role-based dashboards
│   │   ├── meeting/            # Meeting room pages
│   │   └── join.js             # Join meeting page
│   └── styles/                 # Global styles
├── backend/                     # Node.js API (Port 8000)
│   ├── models/                 # MongoDB schemas
│   │   ├── User.js             # User model
│   │   ├── Session.js          # Interview session model
│   │   └── Event.js            # Proctoring events model
│   ├── routes/                 # API endpoints
│   │   ├── auth.js             # Authentication routes
│   │   ├── sessions.js         # Session management
│   │   ├── events.js           # Event logging
│   │   └── reports.js          # Report generation
│   └── server.js               # Main server file
├── docs/                       # Documentation
└── reports/                    # Sample reports
```

## 🛠️ Setup Instructions

### Prerequisites
- Node.js 18+ 
- MongoDB Atlas account (or local MongoDB)
- Git

### 1. Clone and Install
```bash
git clone <repository-url>
cd video-proctoring-system
npm run install:all
```

### 2. Environment Setup

**Backend (.env)**:
```bash
cd backend
cp .env.example .env
```

Update the `.env` file:
```env
PORT=8000
MONGODB_URI=mongodb+srv://yashamanmeena1:28CGXOYIv5auk9hw@ahoum.swqlg50.mongodb.net/proctoring
NODE_ENV=development
JWT_SECRET=proctoring_secret_key_2024
```

### 3. Start the Application
```bash
# From root directory
npm run dev
```

This will start:
- **Frontend**: http://10.183.82.185:8001
- **Backend API**: http://10.183.82.185:8000

### 4. Create Demo Accounts

**Interviewer Account**:
- Email: `interviewer@demo.com`
- Password: `password123`

**Candidate Account**:
- Email: `candidate@demo.com`
- Password: `password123`

## 🎮 How to Use

### For Interviewers:

1. **Register/Login** as an interviewer
2. **Create Interview Session** from dashboard
3. **Share Meet Code** with candidate (format: ABCD-EFGH-IJKL)
4. **Start Interview** when candidate joins
5. **Monitor in Real-time** with AI proctoring alerts
6. **End Session** and view comprehensive reports

### For Candidates:

1. **Join Meeting** using meet code at `/join`
2. **Test Camera/Microphone** in pre-join screen
3. **Join Interview** after device setup
4. **Participate** while AI monitors behavior
5. **Leave** when interview is complete

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

### Sessions
- `POST /api/sessions` - Create interview session (Interviewer)
- `POST /api/sessions/join/:meetCode` - Join session by meet code
- `GET /api/sessions/:sessionId` - Get session details
- `POST /api/sessions/:sessionId/start` - Start session (Interviewer)
- `POST /api/sessions/:sessionId/end` - End session

### Events & Reports
- `POST /api/events` - Log proctoring event
- `GET /api/events/session/:sessionId` - Get session events
- `GET /api/reports/:sessionId` - Generate report
- `GET /api/reports/:sessionId/pdf` - Download PDF report

## 🤖 AI Proctoring Events

| Event Type | Description | Severity | Deduction |
|------------|-------------|----------|-----------|
| `focus_lost` | Not looking at screen >5s | Medium | -5 points |
| `face_absent` | No face detected >10s | High | -10 points |
| `multiple_faces` | Multiple faces in frame | High | -20 points |
| `phone_detected` | Mobile phone detected | High | -15 points |
| `book_detected` | Book/notes detected | High | -15 points |
| `device_detected` | Electronic device detected | Medium | -15 points |

## 📊 Integrity Scoring

- **Base Score**: 100 points
- **Deductions**: Applied per incident based on severity
- **Final Score**: Used to generate recommendations
- **Thresholds**: 
  - 90-100: Excellent
  - 75-89: Good  
  - 60-74: Fair
  - 40-59: Poor
  - 0-39: Critical

## 🔒 Security Features

- **JWT Authentication** with secure token management
- **Password Hashing** using bcrypt
- **Role-based Access Control** (Interviewer/Candidate)
- **Session Validation** and authorization
- **CORS Configuration** for secure API access

## 🚀 Deployment

### Quick Deploy Options:

**Backend (Heroku)**:
```bash
cd backend
heroku create proctoring-api
heroku config:set MONGODB_URI=your_mongodb_uri
git push heroku main
```

**Frontend (Vercel)**:
```bash
cd frontend
vercel --prod
```

### Environment Variables for Production:

**Backend**:
```env
PORT=8000
MONGODB_URI=your_production_mongodb_uri
NODE_ENV=production
JWT_SECRET=your_secure_jwt_secret
```

**Frontend**:
```env
NEXT_PUBLIC_API_URL=https://your-api-domain.com
```

## 🧪 Testing

The system includes simulation for AI detection during development. For production:

1. Replace simulation functions with real ML models
2. Integrate TensorFlow.js COCO-SSD for object detection
3. Add MediaPipe for face detection and eye tracking
4. Implement audio analysis for background noise detection

## 📝 License

This project is created for educational and demonstration purposes.

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## 📞 Support

For support and questions:
- Create an issue in the repository
- Check the documentation in `/docs`
- Review the API documentation

---

**Built with ❤️ for secure and intelligent video interviews**