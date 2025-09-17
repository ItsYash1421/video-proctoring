import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import axios from 'axios';
import { Download, Eye, Users, Smartphone, Book, AlertTriangle } from 'lucide-react';
import config from '../../config';

export default function Report() {
  const router = useRouter();
  const { sessionId } = router.query;
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (sessionId) {
      fetchReport();
    }
  }, [sessionId]);

  const fetchReport = async () => {
    try {
      const response = await axios.get(config.getApiUrl(`/reports/${sessionId}`));
      setReport(response.data);
    } catch (error) {
      console.error('Error fetching report:', error);
    } finally {
      setLoading(false);
    }
  };

  const downloadPDF = async () => {
    try {
      const response = await axios.get(config.getApiUrl(`/reports/${sessionId}/pdf`), {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `proctoring-report-${sessionId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Error downloading PDF:', error);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-600 bg-green-100';
    if (score >= 60) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getEventIcon = (eventType) => {
    const icons = {
      'focus_lost': <Eye className="w-5 h-5" />,
      'face_absent': <Eye className="w-5 h-5" />,
      'multiple_faces': <Users className="w-5 h-5" />,
      'phone_detected': <Smartphone className="w-5 h-5" />,
      'book_detected': <Book className="w-5 h-5" />,
      'notes_detected': <Book className="w-5 h-5" />,
      'device_detected': <AlertTriangle className="w-5 h-5" />
    };
    return icons[eventType] || <AlertTriangle className="w-5 h-5" />;
  };

  const formatEventType = (eventType) => {
    return eventType.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Generating report...</p>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Report Not Found</h1>
          <p className="text-gray-600">The requested report could not be found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Proctoring Report</h1>
              <p className="text-gray-600">Session ID: {report.sessionInfo.sessionId}</p>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={downloadPDF}
                className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>
              <button
                onClick={() => router.push('/')}
                className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
              >
                New Session
              </button>
            </div>
          </div>
        </div>

        {/* Session Info */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Session Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Candidate Name</p>
              <p className="font-semibold">{report.sessionInfo.candidateName}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Candidate Email</p>
              <p className="font-semibold">{report.sessionInfo.candidateEmail}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Interviewer</p>
              <p className="font-semibold">{report.sessionInfo.interviewerName}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Duration</p>
              <p className="font-semibold">{report.sessionInfo.duration} minutes</p>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Summary</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-600">{report.summary.totalEvents}</p>
              <p className="text-sm text-gray-500">Total Events</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-yellow-600">{report.summary.focusLostCount}</p>
              <p className="text-sm text-gray-500">Focus Lost</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-red-600">{report.summary.suspiciousItemsCount}</p>
              <p className="text-sm text-gray-500">Suspicious Items</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-purple-600">{report.summary.multiplefacesCount}</p>
              <p className="text-sm text-gray-500">Multiple Faces</p>
            </div>
          </div>

          <div className="text-center">
            <div className={`inline-flex items-center px-6 py-3 rounded-lg ${getScoreColor(report.summary.integrityScore)}`}>
              <span className="text-3xl font-bold mr-2">{report.summary.integrityScore}</span>
              <span className="text-lg">/100</span>
            </div>
            <p className="mt-2 text-lg font-semibold">Integrity Score</p>
            <p className="text-gray-600">{report.recommendation}</p>
          </div>
        </div>

        {/* Event Breakdown */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Event Breakdown</h2>
          <div className="space-y-3">
            {Object.entries(report.eventBreakdown).map(([eventType, count]) => (
              <div key={eventType} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="text-gray-600">
                    {getEventIcon(eventType)}
                  </div>
                  <span className="font-medium">{formatEventType(eventType)}</span>
                </div>
                <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Suspicious Events */}
        {report.suspiciousEvents.length > 0 && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Suspicious Events</h2>
            <div className="space-y-3">
              {report.suspiciousEvents.map((event, index) => (
                <div key={index} className="border-l-4 border-red-500 bg-red-50 p-4 rounded-r-lg">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-red-800">{formatEventType(event.type)}</p>
                      <p className="text-red-700 text-sm mt-1">{event.description}</p>
                      <p className="text-red-600 text-xs mt-2">
                        {new Date(event.timestamp).toLocaleString()}
                      </p>
                    </div>
                    {event.confidence && (
                      <span className="bg-red-200 text-red-800 px-2 py-1 rounded text-xs">
                        {Math.round(event.confidence * 100)}% confidence
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}