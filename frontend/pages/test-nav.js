import Link from 'next/link';
import { Camera, Zap, Bug, TestTube } from 'lucide-react';

export default function TestNav() {
  const testPages = [
    {
      title: 'Camera Debug',
      description: 'Comprehensive camera diagnostics and troubleshooting',
      href: '/camera-debug',
      icon: Bug,
      color: 'bg-red-600 hover:bg-red-700'
    },
    {
      title: 'Simple Video Test',
      description: 'Basic video stream test with detailed debug info',
      href: '/simple-test',
      icon: Camera,
      color: 'bg-blue-600 hover:bg-blue-700'
    },
    {
      title: 'AI Detection Test',
      description: 'Full AI detection system with face and object detection',
      href: '/test-detection',
      icon: TestTube,
      color: 'bg-green-600 hover:bg-green-700'
    }
  ];

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-4">AI Detection Test Suite</h1>
          <p className="text-gray-400 text-lg">
            Choose a test page to diagnose and test the AI detection system
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testPages.map((page) => {
            const Icon = page.icon;
            return (
              <Link key={page.href} href={page.href}>
                <div className={`${page.color} rounded-lg p-6 transition-all duration-200 transform hover:scale-105 cursor-pointer`}>
                  <div className="text-center">
                    <Icon className="w-12 h-12 mx-auto mb-4" />
                    <h2 className="text-xl font-semibold mb-2">{page.title}</h2>
                    <p className="text-sm opacity-90">{page.description}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-12 bg-gray-800 rounded-lg p-6">
          <h2 className="text-2xl font-semibold mb-4">Testing Workflow</h2>
          <div className="space-y-4">
            <div className="flex items-start space-x-4">
              <div className="bg-red-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">1</div>
              <div>
                <h3 className="font-semibold">Start with Camera Debug</h3>
                <p className="text-gray-400 text-sm">Run comprehensive diagnostics to identify any camera or browser issues</p>
              </div>
            </div>
            
            <div className="flex items-start space-x-4">
              <div className="bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">2</div>
              <div>
                <h3 className="font-semibold">Test Basic Video</h3>
                <p className="text-gray-400 text-sm">Verify that video streaming works correctly with detailed debug information</p>
              </div>
            </div>
            
            <div className="flex items-start space-x-4">
              <div className="bg-green-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">3</div>
              <div>
                <h3 className="font-semibold">Test AI Detection</h3>
                <p className="text-gray-400 text-sm">Run the full AI detection system with face tracking and object detection</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Common Issues</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <h3 className="font-medium text-yellow-400 mb-2">Video Not Showing:</h3>
              <ul className="list-disc list-inside text-gray-300 space-y-1">
                <li>Check camera permissions</li>
                <li>Ensure HTTPS or localhost</li>
                <li>Close other apps using camera</li>
                <li>Try different browser</li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-medium text-yellow-400 mb-2">AI Detection Not Working:</h3>
              <ul className="list-disc list-inside text-gray-300 space-y-1">
                <li>Wait for models to load</li>
                <li>Check browser console</li>
                <li>Ensure good lighting</li>
                <li>Verify internet connection</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center">
          <Link href="/" className="text-blue-400 hover:text-blue-300 underline">
            ← Back to Main Application
          </Link>
        </div>
      </div>
    </div>
  );
}