import { useState, useRef, useEffect } from 'react';
import { Video, VideoOff, Mic, MicOff, Settings, ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';

export default function PreJoinScreen({ session, user, userRole, onJoin, onCancel }) {
  const [mediaSettings, setMediaSettings] = useState({
    video: true,
    audio: true
  });
  const [devices, setDevices] = useState({
    cameras: [],
    microphones: [],
    speakers: []
  });
  const [selectedDevices, setSelectedDevices] = useState({
    camera: '',
    microphone: '',
    speaker: ''
  });
  const [stream, setStream] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    getDevices();
    startPreview();
    
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const getDevices = async () => {
    try {
      const deviceList = await navigator.mediaDevices.enumerateDevices();
      setDevices({
        cameras: deviceList.filter(device => device.kind === 'videoinput'),
        microphones: deviceList.filter(device => device.kind === 'audioinput'),
        speakers: deviceList.filter(device => device.kind === 'audiooutput')
      });
    } catch (error) {
      console.error('Error getting devices:', error);
    }
  };

  const startPreview = async () => {
    try {
      const constraints = {
        video: mediaSettings.video ? {
          deviceId: selectedDevices.camera || undefined
        } : false,
        audio: mediaSettings.audio ? {
          deviceId: selectedDevices.microphone || undefined
        } : false
      };

      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      
      setStream(newStream);
    } catch (error) {
      console.error('Error accessing media devices:', error);
    }
  };

  const toggleVideo = () => {
    setMediaSettings(prev => ({ ...prev, video: !prev.video }));
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !mediaSettings.video;
      }
    }
  };

  const toggleAudio = () => {
    setMediaSettings(prev => ({ ...prev, audio: !prev.audio }));
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !mediaSettings.audio;
      }
    }
  };

  const handleJoin = () => {
    onJoin(mediaSettings);
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">Ready to join?</h1>
          <p className="text-gray-300">{session.title}</p>
          <p className="text-sm text-gray-400">
            {format(new Date(session.scheduledTime), 'MMMM dd, yyyy • HH:mm')}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Video Preview */}
          <div className="lg:col-span-2">
            <div className="bg-black rounded-lg overflow-hidden relative aspect-video">
              {mediaSettings.video && stream ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-800">
                  <div className="text-center">
                    <VideoOff className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-400">Camera is off</p>
                  </div>
                </div>
              )}
              
              {/* User info overlay */}
              <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 text-white px-3 py-1 rounded">
                {user.name} ({userRole})
              </div>
            </div>

            {/* Media Controls */}
            <div className="flex justify-center space-x-4 mt-6">
              <button
                onClick={toggleVideo}
                className={`p-4 rounded-full ${
                  mediaSettings.video 
                    ? 'bg-gray-700 hover:bg-gray-600' 
                    : 'bg-red-600 hover:bg-red-700'
                } text-white transition-colors`}
              >
                {mediaSettings.video ? (
                  <Video className="w-6 h-6" />
                ) : (
                  <VideoOff className="w-6 h-6" />
                )}
              </button>

              <button
                onClick={toggleAudio}
                className={`p-4 rounded-full ${
                  mediaSettings.audio 
                    ? 'bg-gray-700 hover:bg-gray-600' 
                    : 'bg-red-600 hover:bg-red-700'
                } text-white transition-colors`}
              >
                {mediaSettings.audio ? (
                  <Mic className="w-6 h-6" />
                ) : (
                  <MicOff className="w-6 h-6" />
                )}
              </button>

              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-4 rounded-full bg-gray-700 hover:bg-gray-600 text-white transition-colors"
              >
                <Settings className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Session Info & Settings */}
          <div className="space-y-6">
            {/* Session Details */}
            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Session Details</h3>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-gray-400">Title:</span>
                  <p className="text-white">{session.title}</p>
                </div>
                <div>
                  <span className="text-gray-400">Meet Code:</span>
                  <p className="text-white font-mono">{session.meetCode}</p>
                </div>
                <div>
                  <span className="text-gray-400">Interviewer:</span>
                  <p className="text-white">{session.interviewer.name}</p>
                </div>
                {session.description && (
                  <div>
                    <span className="text-gray-400">Description:</span>
                    <p className="text-white">{session.description}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Device Settings */}
            {showSettings && (
              <div className="bg-gray-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Device Settings</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Camera
                    </label>
                    <select
                      value={selectedDevices.camera}
                      onChange={(e) => setSelectedDevices(prev => ({ ...prev, camera: e.target.value }))}
                      className="w-full bg-gray-700 text-white border border-gray-600 rounded px-3 py-2"
                    >
                      <option value="">Default Camera</option>
                      {devices.cameras.map(device => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Camera ${device.deviceId.slice(0, 8)}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Microphone
                    </label>
                    <select
                      value={selectedDevices.microphone}
                      onChange={(e) => setSelectedDevices(prev => ({ ...prev, microphone: e.target.value }))}
                      className="w-full bg-gray-700 text-white border border-gray-600 rounded px-3 py-2"
                    >
                      <option value="">Default Microphone</option>
                      {devices.microphones.map(device => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Microphone ${device.deviceId.slice(0, 8)}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Speaker
                    </label>
                    <select
                      value={selectedDevices.speaker}
                      onChange={(e) => setSelectedDevices(prev => ({ ...prev, speaker: e.target.value }))}
                      className="w-full bg-gray-700 text-white border border-gray-600 rounded px-3 py-2"
                    >
                      <option value="">Default Speaker</option>
                      {devices.speakers.map(device => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Speaker ${device.deviceId.slice(0, 8)}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Proctoring Notice */}
            {userRole === 'candidate' && session.settings?.proctoringEnabled && (
              <div className="bg-yellow-900 border border-yellow-600 rounded-lg p-4">
                <h4 className="text-yellow-200 font-semibold mb-2">AI Proctoring Enabled</h4>
                <p className="text-yellow-100 text-sm">
                  This interview uses AI monitoring to ensure integrity. Please ensure you're in a 
                  quiet, well-lit environment with no unauthorized materials.
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-3">
              <button
                onClick={handleJoin}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg font-semibold transition-colors"
              >
                Join Interview
              </button>
              
              <button
                onClick={onCancel}
                className="w-full bg-gray-700 hover:bg-gray-600 text-white py-3 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center space-x-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Cancel</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}