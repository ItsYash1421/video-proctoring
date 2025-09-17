import { Video } from 'lucide-react';

export default function Loading({ message = 'Loading...' }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="relative">
          <div className="animate-spin rounded-full h-32 w-32 border-4 border-gray-200 border-t-blue-600 mx-auto"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <Video className="w-8 h-8 text-blue-600" />
          </div>
        </div>
        <p className="mt-6 text-lg font-medium text-gray-900">{message}</p>
        <p className="mt-2 text-sm text-gray-500">Please wait a moment</p>
      </div>
    </div>
  );
}