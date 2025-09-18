#!/bin/bash

echo "🚀 Setting up AI Detection System..."

# Navigate to frontend directory
cd frontend

echo "📦 Installing AI/ML dependencies..."

# Install TensorFlow.js and models
npm install @tensorflow/tfjs@^4.22.0
npm install @tensorflow-models/coco-ssd@^2.2.3
npm install @tensorflow-models/blazeface@^0.1.0
npm install @tensorflow-models/face-landmarks-detection@^1.0.5

# Install MediaPipe dependencies
npm install @mediapipe/face_mesh@^0.4.1633559619
npm install @mediapipe/camera_utils@^0.3.1620248257

echo "✅ AI Detection dependencies installed!"

echo "🧪 To test the AI detection system:"
echo "1. Start the development server: npm run dev"
echo "2. Navigate to: http://localhost:8001/test-detection"
echo "3. Click 'Start Video' and test the detection features"

echo ""
echo "📋 Test scenarios:"
echo "• Face Detection: Move out of camera view for 10+ seconds"
echo "• Focus Detection: Look away from screen for 5+ seconds"
echo "• Multiple Faces: Have another person enter the frame"
echo "• Object Detection: Show a phone, book, or electronic device"

echo ""
echo "🎯 AI Detection System setup complete!"