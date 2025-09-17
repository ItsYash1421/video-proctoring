import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../hooks/useAuth';
import MeetingRoom from '../../components/meeting/MeetingRoom';
import PreJoinScreen from '../../components/meeting/PreJoinScreen';
import api from '../../utils/api';
import toast from 'react-hot-toast';

export default function Meeting() {
  const router = useRouter();
  const { sessionId } = router.query;
  const { user } = useAuth();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasJoined, setHasJoined] = useState(false);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    if (!sessionId || !user) return;

    const role = router.query.role || user.role;
    setUserRole(role);
    fetchSession();
  }, [sessionId, user, router.query.role]);

  const fetchSession = async () => {
    try {
      const response = await api.get(`/sessions/${sessionId}`);
      setSession(response.data);
      
      // Check if user is already in the session or has joined before
      const isParticipant = response.data.participants.some(
        p => p.userId === user.userId
      );
      
      // For interviewers, always allow rejoin if it's their session
      if (userRole === 'interviewer' && response.data.interviewer.id === user.userId) {
        setHasJoined(false); // Always show pre-join for interviewers to check settings
      } else if (isParticipant) {
        // For candidates, check if they want to rejoin
        const activeParticipant = response.data.participants.find(
          p => p.userId === user.userId && p.isActive
        );
        setHasJoined(!!activeParticipant);
      }
    } catch (error) {
      console.error('Error fetching session:', error);
      toast.error('Session not found');
      router.push('/');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinMeeting = async (mediaSettings) => {
    try {
      // Always attempt to join/rejoin the session
      await api.post(`/sessions/join/${session.meetCode}`, {
        candidateName: user.name,
        candidateEmail: user.email
      });
      
      setHasJoined(true);
      toast.success('Joined meeting successfully');
    } catch (error) {
      console.error('Error joining meeting:', error);
      toast.error('Failed to join meeting');
    }
  };

  const handleLeaveMeeting = async () => {
    try {
      await api.post(`/sessions/${sessionId}/leave`);
      router.push(userRole === 'interviewer' ? '/dashboard/interviewer' : '/dashboard/candidate');
    } catch (error) {
      console.error('Error leaving meeting:', error);
      router.push('/');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-white">Loading meeting...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center text-white">
          <h1 className="text-2xl font-bold mb-4">Meeting not found</h1>
          <p className="mb-4">The meeting you're looking for doesn't exist or has ended.</p>
          <button
            onClick={() => router.push('/')}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  if (!hasJoined) {
    return (
      <PreJoinScreen
        session={session}
        user={user}
        userRole={userRole}
        onJoin={handleJoinMeeting}
        onCancel={() => router.back()}
      />
    );
  }

  return (
    <MeetingRoom
      session={session}
      user={user}
      userRole={userRole}
      onLeave={handleLeaveMeeting}
    />
  );
}