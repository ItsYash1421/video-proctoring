import { 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  Phone, 
  MessageSquare, 
  Users, 
  Monitor,
  MonitorOff,
  Circle,
  Square,
  Shield,
  PhoneCall
} from 'lucide-react';

export default function MeetingControls({
  mediaSettings,
  userRole,
  isRecording,
  showChat,
  showParticipants,
  showProctoring,
  onToggleVideo,
  onToggleAudio,
  onToggleScreenShare,
  onToggleChat,
  onToggleParticipants,
  onToggleProctoring,
  onStartRecording,
  onStopRecording,
  onEndMeeting,
  onLeave
}) {
  return (
    <div className="bg-gray-800 px-6 py-4 flex items-center justify-between">
      {/* Left Controls - Media */}
      <div className="flex items-center space-x-2">
        <button
          onClick={onToggleVideo}
          className={`p-3 rounded-full ${
            mediaSettings.video 
              ? 'bg-gray-700 hover:bg-gray-600' 
              : 'bg-red-600 hover:bg-red-700'
          } text-white transition-colors`}
          title={mediaSettings.video ? 'Turn off camera' : 'Turn on camera'}
        >
          {mediaSettings.video ? (
            <Video className="w-5 h-5" />
          ) : (
            <VideoOff className="w-5 h-5" />
          )}
        </button>

        <button
          onClick={onToggleAudio}
          className={`p-3 rounded-full ${
            mediaSettings.audio 
              ? 'bg-gray-700 hover:bg-gray-600' 
              : 'bg-red-600 hover:bg-red-700'
          } text-white transition-colors`}
          title={mediaSettings.audio ? 'Mute microphone' : 'Unmute microphone'}
        >
          {mediaSettings.audio ? (
            <Mic className="w-5 h-5" />
          ) : (
            <MicOff className="w-5 h-5" />
          )}
        </button>

        <button
          onClick={onToggleScreenShare}
          className={`p-3 rounded-full ${
            mediaSettings.screenShare 
              ? 'bg-blue-600 hover:bg-blue-700' 
              : 'bg-gray-700 hover:bg-gray-600'
          } text-white transition-colors`}
          title={mediaSettings.screenShare ? 'Stop sharing' : 'Share screen'}
        >
          {mediaSettings.screenShare ? (
            <MonitorOff className="w-5 h-5" />
          ) : (
            <Monitor className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Center Controls - Meeting Actions */}
      <div className="flex items-center space-x-2">
        {userRole === 'interviewer' && (
          <>
            {!isRecording ? (
              <button
                onClick={onStartRecording}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
                title="Start recording"
              >
                <Circle className="w-4 h-4 fill-current" />
                <span>Record</span>
              </button>
            ) : (
              <button
                onClick={onStopRecording}
                className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
                title="Stop recording"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Stop</span>
              </button>
            )}

            <button
              onClick={onEndMeeting}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
              title="End meeting for everyone"
            >
              <PhoneCall className="w-4 h-4" />
              <span>End Meeting</span>
            </button>
          </>
        )}

        <button
          onClick={onLeave}
          className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
          title="Leave meeting"
        >
          <Phone className="w-4 h-4 transform rotate-[135deg]" />
          <span>Leave</span>
        </button>
      </div>

      {/* Right Controls - Panels */}
      <div className="flex items-center space-x-2">
        <button
          onClick={onToggleChat}
          className={`p-3 rounded-full ${
            showChat 
              ? 'bg-blue-600 hover:bg-blue-700' 
              : 'bg-gray-700 hover:bg-gray-600'
          } text-white transition-colors`}
          title="Toggle chat"
        >
          <MessageSquare className="w-5 h-5" />
        </button>

        <button
          onClick={onToggleParticipants}
          className={`p-3 rounded-full ${
            showParticipants 
              ? 'bg-blue-600 hover:bg-blue-700' 
              : 'bg-gray-700 hover:bg-gray-600'
          } text-white transition-colors`}
          title="Toggle participants"
        >
          <Users className="w-5 h-5" />
        </button>

        {userRole === 'interviewer' && (
          <button
            onClick={onToggleProctoring}
            className={`p-3 rounded-full ${
              showProctoring 
                ? 'bg-yellow-600 hover:bg-yellow-700' 
                : 'bg-gray-700 hover:bg-gray-600'
            } text-white transition-colors`}
            title="Toggle proctoring panel"
          >
            <Shield className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}