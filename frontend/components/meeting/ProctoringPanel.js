import { useState } from 'react';
import { 
  X, 
  Shield, 
  AlertTriangle, 
  Eye, 
  Users, 
  Smartphone, 
  Book, 
  Monitor,
  Clock,
  TrendingUp,
  Filter
} from 'lucide-react';
import { format } from 'date-fns';

export default function ProctoringPanel({ events, session, onClose }) {
  const [filter, setFilter] = useState('all');
  const [showStats, setShowStats] = useState(true);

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
      'low': 'text-blue-400 bg-blue-900/20 border-blue-500/30',
      'medium': 'text-yellow-400 bg-yellow-900/20 border-yellow-500/30',
      'high': 'text-red-400 bg-red-900/20 border-red-500/30'
    };
    return colors[severity] || 'text-gray-400 bg-gray-900/20 border-gray-500/30';
  };

  const formatEventType = (eventType) => {
    return eventType.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const filteredEvents = events.filter(event => {
    if (filter === 'all') return true;
    return event.severity === filter;
  });

  const stats = {
    total: events.length,
    high: events.filter(e => e.severity === 'high').length,
    medium: events.filter(e => e.severity === 'medium').length,
    low: events.filter(e => e.severity === 'low').length,
    recent: events.filter(e => 
      new Date() - new Date(e.timestamp) < 5 * 60 * 1000 // Last 5 minutes
    ).length
  };

  const EventItem = ({ event }) => (
    <div className={`p-2.5 rounded-lg border ${getEventColor(event.severity)}`}>
      <div className="flex items-start space-x-2.5">
        <div className="mt-0.5">
          {getEventIcon(event.eventType)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <h4 className="text-sm font-medium text-white truncate">
              {formatEventType(event.eventType)}
            </h4>
            <span className={`text-xs px-1.5 py-0.5 rounded-full flex-shrink-0 ml-2 ${
              event.severity === 'high' 
                ? 'bg-red-600 text-white' 
                : event.severity === 'medium'
                ? 'bg-yellow-600 text-white'
                : 'bg-blue-600 text-white'
            }`}>
              {event.severity}
            </span>
          </div>
          
          <p className="text-xs text-gray-300 mb-1.5 line-clamp-2">
            {event.description}
          </p>
          
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>{format(new Date(event.timestamp), 'HH:mm:ss')}</span>
            <div className="flex items-center space-x-2">
              {event.confidence && (
                <span>{Math.round(event.confidence * 100)}%</span>
              )}
              {event.duration && (
                <span>{event.duration}s</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-gray-800 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        <div className="flex items-center space-x-2">
          <Shield className="w-5 h-5 text-blue-400" />
          <h3 className="text-white font-semibold">AI Proctoring</h3>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Stats Toggle */}
      <div className="p-4 border-b border-gray-700">
        <button
          onClick={() => setShowStats(!showStats)}
          className="flex items-center space-x-2 text-sm text-gray-300 hover:text-white"
        >
          <TrendingUp className="w-4 h-4" />
          <span>Statistics</span>
        </button>
      </div>

      {/* Statistics */}
      {showStats && (
        <div className="p-4 border-b border-gray-700">
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-gray-700 p-3 rounded-lg text-center">
              <p className="text-lg font-bold text-white">{stats.total}</p>
              <p className="text-xs text-gray-400">Total Events</p>
            </div>
            <div className="bg-gray-700 p-3 rounded-lg text-center">
              <p className="text-lg font-bold text-red-400">{stats.high}</p>
              <p className="text-xs text-gray-400">High Priority</p>
            </div>
            <div className="bg-gray-700 p-3 rounded-lg text-center">
              <p className="text-lg font-bold text-yellow-400">{stats.medium}</p>
              <p className="text-xs text-gray-400">Medium</p>
            </div>
            <div className="bg-gray-700 p-3 rounded-lg text-center">
              <p className="text-lg font-bold text-blue-400">{stats.recent}</p>
              <p className="text-xs text-gray-400">Recent (5min)</p>
            </div>
          </div>

          {/* Integrity Score */}
          <div className="bg-gray-700 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-300">Integrity Score</span>
              <span className={`text-lg font-bold ${
                session.integrityScore >= 80 ? 'text-green-400' :
                session.integrityScore >= 60 ? 'text-yellow-400' : 'text-red-400'
              }`}>
                {session.integrityScore}/100
              </span>
            </div>
            <div className="w-full bg-gray-600 rounded-full h-2">
              <div 
                className={`h-2 rounded-full ${
                  session.integrityScore >= 80 ? 'bg-green-400' :
                  session.integrityScore >= 60 ? 'bg-yellow-400' : 'bg-red-400'
                }`}
                style={{ width: `${session.integrityScore}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="p-4 border-b border-gray-700">
        <div className="flex items-center space-x-2 mb-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <span className="text-sm text-gray-300">Filter by severity</span>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="w-full bg-gray-700 text-white border border-gray-600 rounded px-3 py-2 text-sm"
        >
          <option value="all">All Events</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>
      </div>

      {/* Events List */}
      <div className="p-4">
        {filteredEvents.length === 0 ? (
          <div className="text-center text-gray-400 py-6">
            <Shield className="w-8 h-8 mx-auto mb-3 opacity-50" />
            <p className="text-sm">
              {events.length === 0 
                ? "No events detected yet" 
                : "No events match the current filter"
              }
            </p>
            <p className="text-xs mt-1">
              {events.length === 0 
                ? "AI monitoring is active" 
                : "Try adjusting the filter"
              }
            </p>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-medium text-gray-300">
                Recent Events ({filteredEvents.length})
              </h4>
              <Clock className="w-4 h-4 text-gray-400" />
            </div>
            
            {/* Compact container for exactly 2 events with scroll */}
            <div className="overflow-y-auto" style={{ maxHeight: '180px' }}>
              <div className="space-y-2 pr-1">
                {filteredEvents
                  .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                  .map((event, index) => (
                    <EventItem key={index} event={event} />
                  ))}
              </div>
            </div>
            
            {filteredEvents.length > 2 && (
              <div className="mt-2 text-xs text-gray-400 text-center">
                Scroll to see all {filteredEvents.length} events
              </div>
            )}
          </div>
        )}
      </div>

      {/* Status */}
      <div className="flex-shrink-0 p-3 border-t border-gray-700 bg-gray-750">
        <div className="flex items-center space-x-2">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          <span className="text-xs text-gray-400">AI Monitoring Active</span>
        </div>
      </div>
    </div>
  );
}