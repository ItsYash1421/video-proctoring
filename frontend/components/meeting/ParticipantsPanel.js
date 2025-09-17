import { X, User, Users, Crown, Mic, MicOff, Video, VideoOff } from 'lucide-react';

export default function ParticipantsPanel({ participants, currentUser, onClose }) {
  const ParticipantItem = ({ participant, isCurrentUser = false }) => (
    <div className="flex items-center justify-between p-3 hover:bg-gray-700 rounded-lg">
      <div className="flex items-center space-x-3">
        <div className={`p-2 rounded-full ${
          participant.role === 'interviewer' 
            ? 'bg-purple-100 text-purple-600' 
            : 'bg-blue-100 text-blue-600'
        }`}>
          {participant.role === 'interviewer' ? (
            <Crown className="w-4 h-4" />
          ) : (
            <User className="w-4 h-4" />
          )}
        </div>
        
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-white font-medium">
              {participant.name}
              {isCurrentUser && ' (You)'}
            </span>
            {!participant.isActive && (
              <span className="text-xs bg-gray-600 text-gray-300 px-2 py-1 rounded">
                Left
              </span>
            )}
          </div>
          <span className="text-xs text-gray-400 capitalize">
            {participant.role}
          </span>
        </div>
      </div>

      {participant.isActive && (
        <div className="flex items-center space-x-1">
          {/* Audio status */}
          <div className={`p-1 rounded ${
            participant.audioEnabled !== false 
              ? 'bg-green-600' 
              : 'bg-red-600'
          }`}>
            {participant.audioEnabled !== false ? (
              <Mic className="w-3 h-3 text-white" />
            ) : (
              <MicOff className="w-3 h-3 text-white" />
            )}
          </div>
          
          {/* Video status */}
          <div className={`p-1 rounded ${
            participant.videoEnabled !== false 
              ? 'bg-green-600' 
              : 'bg-red-600'
          }`}>
            {participant.videoEnabled !== false ? (
              <Video className="w-3 h-3 text-white" />
            ) : (
              <VideoOff className="w-3 h-3 text-white" />
            )}
          </div>
        </div>
      )}
    </div>
  );

  const activeParticipants = participants.filter(p => p.isActive);
  const inactiveParticipants = participants.filter(p => !p.isActive);

  return (
    <div className="h-full flex flex-col bg-gray-800">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        <div className="flex items-center space-x-2">
          <Users className="w-5 h-5 text-white" />
          <h3 className="text-white font-semibold">
            Participants ({participants.length})
          </h3>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Participants List */}
      <div className="flex-1 overflow-y-auto">
        {/* Active Participants */}
        {activeParticipants.length > 0 && (
          <div className="p-4">
            <h4 className="text-sm font-medium text-gray-300 mb-3">
              In Meeting ({activeParticipants.length})
            </h4>
            <div className="space-y-1">
              {activeParticipants.map((participant) => (
                <ParticipantItem
                  key={participant.userId}
                  participant={participant}
                  isCurrentUser={participant.userId === currentUser.userId}
                />
              ))}
            </div>
          </div>
        )}

        {/* Inactive Participants */}
        {inactiveParticipants.length > 0 && (
          <div className="p-4 border-t border-gray-700">
            <h4 className="text-sm font-medium text-gray-300 mb-3">
              Left Meeting ({inactiveParticipants.length})
            </h4>
            <div className="space-y-1">
              {inactiveParticipants.map((participant) => (
                <ParticipantItem
                  key={`${participant.userId}-inactive`}
                  participant={participant}
                  isCurrentUser={participant.userId === currentUser.userId}
                />
              ))}
            </div>
          </div>
        )}

        {participants.length === 0 && (
          <div className="text-center text-gray-400 mt-8 p-4">
            <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p className="text-sm">No other participants</p>
            <p className="text-xs mt-1">Invite others to join the meeting</p>
          </div>
        )}
      </div>

      {/* Meeting Info */}
      <div className="p-4 border-t border-gray-700 bg-gray-750">
        <div className="text-xs text-gray-400 space-y-1">
          <div className="flex justify-between">
            <span>Active:</span>
            <span className="text-green-400">{activeParticipants.length}</span>
          </div>
          <div className="flex justify-between">
            <span>Total joined:</span>
            <span className="text-blue-400">{participants.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}