import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { Video, ArrowLeft, Users } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function JoinMeeting() {
  const router = useRouter();
  const { user } = useAuth();
  const [meetCode, setMeetCode] = useState('');
  const [candidateInfo, setCandidateInfo] = useState({
    name: '',
    email: ''
  });
  const [loading, setLoading] = useState(false);

  // Auto-fill meet code from URL parameter
  useEffect(() => {
    if (router.query.code) {
      const formattedCode = formatMeetCode(router.query.code);
      setMeetCode(formattedCode);
    }
  }, [router.query.code]);

  const formatMeetCode = (value) => {
    // Remove all non-alphanumeric characters except hyphens
    const cleaned = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    
    // Add hyphens every 4 characters
    const formatted = cleaned.replace(/(.{4})/g, '$1-').slice(0, 14);
    
    return formatted;
  };

  const handleMeetCodeChange = (e) => {
    const formatted = formatMeetCode(e.target.value);
    setMeetCode(formatted);
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    
    if (meetCode.length !== 14) {
      toast.error('Please enter a valid meet code');
      return;
    }

    if (!user && (!candidateInfo.name || !candidateInfo.email)) {
      toast.error('Please provide your name and email');
      return;
    }

    setLoading(true);

    try {
      let joinData = {};
      
      if (!user) {
        // Guest joining - need to register first
        const registerResponse = await api.post('/auth/register', {
          name: candidateInfo.name,
          email: candidateInfo.email,
          password: 'temp_' + Date.now(), // Temporary password for guest
          role: 'candidate'
        });
        
        // Store token for subsequent requests
        localStorage.setItem('token', registerResponse.data.token);
        
        joinData = {
          candidateName: candidateInfo.name,
          candidateEmail: candidateInfo.email
        };
      } else {
        joinData = {
          candidateName: user.name,
          candidateEmail: user.email
        };
      }

      const response = await api.post(`/sessions/join/${meetCode}`, joinData);
      
      const sessionId = response.data.session.sessionId;
      router.push(`/meeting/${sessionId}?role=candidate`);
      
    } catch (error) {
      console.error('Join error:', error);
      const message = error.response?.data?.error || 'Failed to join meeting';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {/* Back to home */}
        <Link href="/" className="inline-flex items-center text-blue-600 hover:text-blue-800 mb-8">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to home
        </Link>

        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="text-center mb-8">
            <div className="flex items-center justify-center space-x-2 mb-4">
              <Video className="w-8 h-8 text-blue-600" />
              <span className="text-2xl font-bold text-gray-900">ProctorMeet</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Join Interview</h1>
            <p className="text-gray-600">Enter the meeting code to join</p>
          </div>

          <form onSubmit={handleJoin} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Meeting Code
              </label>
              <input
                type="text"
                value={meetCode}
                onChange={handleMeetCodeChange}
                required
                maxLength={14}
                className="w-full px-3 py-3 text-center text-lg font-mono border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent tracking-wider"
                placeholder="XXXX-XXXX-XXXX"
              />
              <p className="text-xs text-gray-500 mt-1">
                Enter the 12-character code provided by the interviewer
              </p>
            </div>

            {!user && (
              <>
                <div className="border-t pt-6">
                  <div className="flex items-center space-x-2 mb-4">
                    <Users className="w-5 h-5 text-gray-400" />
                    <span className="text-sm font-medium text-gray-700">Your Information</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={candidateInfo.name}
                    onChange={(e) => setCandidateInfo({ ...candidateInfo, name: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter your full name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={candidateInfo.email}
                    onChange={(e) => setCandidateInfo({ ...candidateInfo, email: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter your email"
                  />
                </div>
              </>
            )}

            {user && (
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-blue-800">
                  Joining as: <span className="font-semibold">{user.name}</span>
                </p>
                <p className="text-xs text-blue-600">{user.email}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {loading ? 'Joining...' : 'Join Interview'}
            </button>
          </form>

          {!user && (
            <div className="mt-6 text-center">
              <p className="text-gray-600 text-sm">
                Have an account?{' '}
                <Link href="/auth/login" className="text-blue-600 hover:text-blue-800 font-medium">
                  Sign in first
                </Link>
              </p>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-gray-200">
            <div className="text-center">
              <p className="text-xs text-gray-500 mb-2">Need help?</p>
              <p className="text-xs text-gray-400">
                Contact the interviewer if you're having trouble joining
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}