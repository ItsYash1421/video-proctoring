import { useState, useEffect } from 'react';
import { Clock, User, Mail, UserCheck } from 'lucide-react';

export default function SessionInfo({ session }) {
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      if (session && session.startTime) {
        const start = new Date(session.startTime);
        const now = new Date();
        const diff = Math.floor((now - start) / 1000); // seconds
        setDuration(diff);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [session]);

  const formatDuration = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  if (!session) return null;

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Interview Session</h1>
          <p className="text-gray-600">Session ID: {session.sessionId}</p>
        </div>
        <div className="text-right">
          <div className="flex items-center space-x-2 text-lg font-semibold text-blue-600">
            <Clock className="w-5 h-5" />
            <span>{formatDuration(duration)}</span>
          </div>
          <p className="text-sm text-gray-500">
            Started at {formatTime(session.startTime)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-100 p-2 rounded-lg">
            <User className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Candidate</p>
            <p className="font-semibold">{session.candidateName}</p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="bg-green-100 p-2 rounded-lg">
            <Mail className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Email</p>
            <p className="font-semibold text-sm">{session.candidateEmail}</p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="bg-purple-100 p-2 rounded-lg">
            <UserCheck className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Interviewer</p>
            <p className="font-semibold">{session.interviewerName}</p>
          </div>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-medium text-green-600">Live</span>
            </div>
            <div className="text-sm text-gray-500">
              Status: <span className="font-medium capitalize">{session.status}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-500">Integrity Score</p>
            <p className={`text-lg font-bold ${
              session.integrityScore >= 80 ? 'text-green-600' :
              session.integrityScore >= 60 ? 'text-yellow-600' : 'text-red-600'
            }`}>
              {session.integrityScore}/100
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}