import Link from 'next/link';
import { Video, ArrowLeft, Home } from 'lucide-react';

export default function Custom404() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="mb-8">
          <div className="flex items-center justify-center space-x-2 mb-6">
            <Video className="w-12 h-12 text-blue-600" />
            <span className="text-3xl font-bold text-gray-900">ProctorMeet</span>
          </div>
          
          <div className="text-9xl font-bold text-blue-600 mb-4">404</div>
          
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Page Not Found
          </h1>
          
          <p className="text-gray-600 mb-8">
            The page you're looking for doesn't exist or has been moved.
          </p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/"
            className="flex items-center justify-center space-x-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Go Home</span>
          </Link>
          
          <button
            onClick={() => window.history.back()}
            className="flex items-center justify-center space-x-2 bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go Back</span>
          </button>
        </div>
        
        <div className="mt-12 pt-8 border-t border-gray-200">
          <p className="text-sm text-gray-500">
            Need help? Check out our{' '}
            <Link href="/join" className="text-blue-600 hover:text-blue-800 font-medium">
              join meeting
            </Link>{' '}
            page or{' '}
            <Link href="/auth/login" className="text-blue-600 hover:text-blue-800 font-medium">
              sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}