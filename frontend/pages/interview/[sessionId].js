import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import Webcam from 'react-webcam';
import io from 'socket.io-client';
import axios from 'axios';
import DetectionEngine from '../../components/DetectionEngine';
import AlertPanel from '../../components/AlertPanel';
import SessionInfo from '../../components/SessionInfo';
import config from '../../config';

export default function Interview() {
  const router = useRouter();
  const { sessionId } = router.query;
  const webcamRef = useRef(null);
  const socketRef = useRef(null);
  
  const [session, setSession] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [detectionStatus, setDetectionStatus] = useState('active');
  const [events, setEvents] = useState([]);

  useEffect(() => {
    if (!sessionId) return;

    // Initialize socket connection
    socketRef.current = io(config.getSocketUrl());
    socketRef.current.emit('join-session', sessionId);

    // Listen for real-time alerts
    socketRef.current.on('real-time-alert', (data) => {
      setAlerts(prev => [...prev, data]);
    });

    // Fetch session data
    fetchSession();

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [sessionId]);

  const fetchSession = async () => {
    try {
      const response = await axios.get(config.getApiUrl(`/sessions/${sessionId}`));
      setSession(response.data);
    } catch (error) {
      console.error('Error fetching session:', error);
    }
  };

  const startRecording = () => {
    setIsRecording(true);
  };

  const stopRecording = async () => {
    setIsRecording(false);
    try {
      await axios.post(config.getApiUrl(`/sessions/${sessionId}/end`));
      router.push(`/report/${sessionId}`);
    } catch (error) {
      console.error('Error ending session:', error);
    }
  };

  const logEvent = async (eventData) => {
    try {
      const response = await axios.post(config.getApiUrl('/events'), {
        sessionId,
        ...eventData
      });
      
      setEvents(prev => [...prev, response.data]);
      
      // Emit to socket for real-time alerts
      if (socketRef.current) {
        socketRef.current.emit('detection-event', {
          sessionId,
          ...eventData
        });
      }
    } catch (error) {
      console.error('Error logging event:', error);
    }
  };

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-7xl mx-auto">
        <SessionInfo session={session} />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
          {/* Video Feed */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">Candidate Video</h2>
                <div className="flex space-x-2">
                  {!isRecording ? (
                    <button
                      onClick={startRecording}
                      className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
                    >
                      Start Recording
                    </button>
                  ) : (
                    <button
                      onClick={stopRecording}
                      className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700"
                    >
                      End Interview
                    </button>
                  )}
                </div>
              </div>
              
              <div className="video-container relative">
                <Webcam
                  ref={webcamRef}
                  audio={true}
                  width="100%"
                  height="auto"
                  screenshotFormat="image/jpeg"
                  className="w-full rounded-lg"
                />
                
                <div className={`detection-indicator ${
                  detectionStatus === 'active' ? 'detection-active' :
                  detectionStatus === 'warning' ? 'detection-warning' : 'detection-danger'
                }`}>
                  {detectionStatus === 'active' ? '● MONITORING' :
                   detectionStatus === 'warning' ? '⚠ WARNING' : '🚨 ALERT'}
                </div>
                
                {alerts.length > 0 && alerts[alerts.length - 1] && (
                  <div className="alert-overlay">
                    {alerts[alerts.length - 1].description}
                  </div>
                )}
              </div>
              
              {isRecording && (
                <DetectionEngine
                  webcamRef={webcamRef}
                  onEvent={logEvent}
                  onStatusChange={setDetectionStatus}
                />
              )}
            </div>
          </div>
          
          {/* Alerts Panel */}
          <div className="lg:col-span-1">
            <AlertPanel alerts={alerts} events={events} />
          </div>
        </div>
      </div>
    </div>
  );
}