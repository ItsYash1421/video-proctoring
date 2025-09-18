import { useState, useEffect } from 'react';
import { Eye, EyeOff, Users, Smartphone, AlertTriangle, CheckCircle } from 'lucide-react';

export default function DetectionStatus({ detectionEngine }) {
  const [status, setStatus] = useState(null);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    if (!detectionEngine) return;

    const updateStatus = () => {
      const currentStatus = detectionEngine.getDetectionStatus();
      setStatus(currentStatus);
    };

    // Update status every second
    const interval = setInterval(updateStatus, 1000);
    updateStatus(); // Initial update

    return () => clearInterval(interval);
  }, [detectionEngine]);

  if (!status) return null;

  const getStatusColor = (isGood) => {
    return isGood ? 'text-green-400' : 'text-red-400';
  };

  const getStatusIcon = (type, isGood) => {
    const iconClass = `w-4 h-4 ${getStatusColor(isGood)}`;
    
    switch (type) {
      case 'face':
        return isGood ? <Eye className={iconClass} /> : <EyeOff className={iconClass} />;
      case 'focus':
        return isGood ? <CheckCircle className={iconClass} /> : <AlertTriangle className={iconClass} />;
      case 'object':
        return <Smartphone className={iconClass} />;
      default:
        return <AlertTriangle className={iconClass} />;
    }
  };

  return (
    <div className="absolute top-4 right-4 bg-black bg-opacity-70 text-white p-3 rounded-lg text-xs max-w-xs">
      <div className="flex items-center space-x-2 mb-2">
        <div className={`w-2 h-2 rounded-full ${status.isDetecting ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
        <span className="font-medium">AI Detection</span>
      </div>
      
      {status.modelsLoaded ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              {getStatusIcon('face', !status.faceAbsent)}
              <span>Face Detection</span>
            </div>
            <span className={getStatusColor(!status.faceAbsent)}>
              {status.faceAbsent ? 'No Face' : 'OK'}
            </span>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              {getStatusIcon('focus', !status.focusLost)}
              <span>Focus Tracking</span>
            </div>
            <span className={getStatusColor(!status.focusLost)}>
              {status.focusLost ? 'Looking Away' : 'Focused'}
            </span>
          </div>
          
          <div className="mt-2 pt-2 border-t border-gray-600">
            <div className="text-xs text-gray-300">
              <div>Detections: {status.stats?.totalDetections || 0}</div>
              <div>Events: {status.stats?.focusEvents || 0}</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
          <span>Loading Models... {status.progress || 0}%</span>
        </div>
      )}
    </div>
  );
}