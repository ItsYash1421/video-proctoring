import { useState } from 'react';
import { AlertTriangle, Eye, Users, Smartphone, Book, Monitor } from 'lucide-react';

export default function AlertPanel({ alerts, events }) {
  const [activeTab, setActiveTab] = useState('live');

  const getEventIcon = (eventType) => {
    const icons = {
      'focus_lost': <Eye className="w-4 h-4" />,
      'face_absent': <Eye className="w-4 h-4" />,
      'multiple_faces': <Users className="w-4 h-4" />,
      'phone_detected': <Smartphone className="w-4 h-4" />,
      'book_detected': <Book className="w-4 h-4" />,
      'notes_detected': <Book className="w-4 h-4" />,
      'device_detected': <Monitor className="w-4 h-4" />
    };
    return icons[eventType] || <AlertTriangle className="w-4 h-4" />;
  };

  const getEventColor = (severity) => {
    const colors = {
      'low': 'text-blue-600 bg-blue-50',
      'medium': 'text-yellow-600 bg-yellow-50',
      'high': 'text-red-600 bg-red-50'
    };
    return colors[severity] || 'text-gray-600 bg-gray-50';
  };

  const formatEventType = (eventType) => {
    return eventType.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Monitoring Panel</h2>
        <div className="flex space-x-2">
          <button
            onClick={() => setActiveTab('live')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              activeTab === 'live' 
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Live Alerts
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              activeTab === 'events' 
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            All Events
          </button>
        </div>
      </div>

      <div className="space-y-3 max-h-96 overflow-y-auto">
        {activeTab === 'live' && (
          <>
            {alerts.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <AlertTriangle className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>No alerts yet</p>
                <p className="text-sm">Monitoring is active</p>
              </div>
            ) : (
              alerts.slice(-10).reverse().map((alert, index) => (
                <div
                  key={index}
                  className={`p-3 rounded-lg border-l-4 ${
                    alert.severity === 'high' 
                      ? 'border-red-500 bg-red-50' 
                      : alert.severity === 'medium'
                      ? 'border-yellow-500 bg-yellow-50'
                      : 'border-blue-500 bg-blue-50'
                  }`}
                >
                  <div className="flex items-start space-x-2">
                    <div className={`mt-1 ${
                      alert.severity === 'high' 
                        ? 'text-red-600' 
                        : alert.severity === 'medium'
                        ? 'text-yellow-600'
                        : 'text-blue-600'
                    }`}>
                      {getEventIcon(alert.eventType)}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">
                        {formatEventType(alert.eventType)}
                      </p>
                      <p className="text-xs text-gray-600 mt-1">
                        {alert.description}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {formatTime(alert.timestamp || Date.now())}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {activeTab === 'events' && (
          <>
            {events.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Monitor className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>No events recorded</p>
                <p className="text-sm">Events will appear here</p>
              </div>
            ) : (
              events.slice().reverse().map((event, index) => (
                <div
                  key={event._id || index}
                  className={`p-3 rounded-lg ${getEventColor(event.severity)}`}
                >
                  <div className="flex items-start space-x-2">
                    <div className="mt-1">
                      {getEventIcon(event.eventType)}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <p className="font-medium text-sm">
                          {formatEventType(event.eventType)}
                        </p>
                        {event.confidence && (
                          <span className="text-xs bg-white px-2 py-1 rounded">
                            {Math.round(event.confidence * 100)}%
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-1">
                        {event.description}
                      </p>
                      <div className="flex justify-between items-center mt-2">
                        <p className="text-xs text-gray-500">
                          {formatTime(event.timestamp)}
                        </p>
                        {event.duration && (
                          <span className="text-xs bg-white px-2 py-1 rounded">
                            {event.duration}s
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </div>

      <div className="mt-4 pt-4 border-t">
        <div className="grid grid-cols-2 gap-4 text-center">
          <div>
            <p className="text-2xl font-bold text-blue-600">{events.length}</p>
            <p className="text-xs text-gray-500">Total Events</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-red-600">
              {events.filter(e => e.severity === 'high').length}
            </p>
            <p className="text-xs text-gray-500">High Priority</p>
          </div>
        </div>
      </div>
    </div>
  );
}