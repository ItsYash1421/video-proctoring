import { Wifi, WifiOff, AlertCircle, CheckCircle } from 'lucide-react';

export default function ConnectionStatus({ connectionStatus, participants }) {
  const getConnectionIcon = (status) => {
    switch (status) {
      case 'connected':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'connecting':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      case 'disconnected':
      case 'failed':
        return <WifiOff className="w-4 h-4 text-red-500" />;
      default:
        return <Wifi className="w-4 h-4 text-gray-500" />;
    }
  };

  const getConnectionText = (status) => {
    switch (status) {
      case 'connected':
        return 'Connected';
      case 'connecting':
        return 'Connecting...';
      case 'disconnected':
        return 'Disconnected';
      case 'failed':
        return 'Connection Failed';
      default:
        return 'Unknown';
    }
  };

  const connectedCount = Array.from(connectionStatus.values()).filter(
    status => status === 'connected'
  ).length;

  return (
    <div className="flex items-center space-x-2 text-sm">
      <div className="flex items-center space-x-1">
        {connectedCount === participants.length ? (
          <CheckCircle className="w-4 h-4 text-green-500" />
        ) : connectedCount > 0 ? (
          <AlertCircle className="w-4 h-4 text-yellow-500" />
        ) : (
          <WifiOff className="w-4 h-4 text-red-500" />
        )}
        <span className="text-gray-300">
          {connectedCount}/{participants.length} connected
        </span>
      </div>
      
      {/* Detailed status for each participant */}
      <div className="hidden md:flex items-center space-x-2">
        {participants.map(participant => {
          const status = connectionStatus.get(participant.socketId) || 'unknown';
          return (
            <div
              key={participant.userId}
              className="flex items-center space-x-1"
              title={`${participant.name}: ${getConnectionText(status)}`}
            >
              {getConnectionIcon(status)}
              <span className="text-xs text-gray-400 max-w-20 truncate">
                {participant.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}