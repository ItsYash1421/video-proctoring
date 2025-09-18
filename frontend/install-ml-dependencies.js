#!/usr/bin/env node

/**
 * Optional ML Dependencies Installer
 * Installs TensorFlow.js and related models for enhanced AI detection
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🤖 AI Detection System - ML Dependencies Installer');
console.log('================================================');

// Compatible versions that work together
const dependencies = [
  '@tensorflow/tfjs@latest',
  '@tensorflow-models/coco-ssd@latest',
  '@tensorflow-models/blazeface@latest'
];

// Fallback minimal dependencies
const fallbackDependencies = [
  '@tensorflow/tfjs',
  '@tensorflow-models/coco-ssd'
];

const checkIfInFrontendDir = () => {
  const packageJsonPath = path.join(process.cwd(), 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    console.error('❌ package.json not found. Please run this script from the frontend directory.');
    process.exit(1);
  }

  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  if (!packageJson.name || !packageJson.name.includes('frontend')) {
    console.log('⚠️  Make sure you are in the frontend directory');
  }
};

const installDependencies = async () => {
  console.log('📦 Installing TensorFlow.js and AI models...');
  console.log('This may take a few minutes...\n');

  // Try main installation first
  try {
    const command = `npm install ${dependencies.join(' ')}`;
    console.log(`Running: ${command}\n`);

    execSync(command, { stdio: 'inherit' });
    console.log('\n✅ Enhanced ML dependencies installed successfully!');
    
  } catch (error) {
    console.log('\n⚠️ Main installation failed, trying with --legacy-peer-deps...');
    
    try {
      const legacyCommand = `npm install ${dependencies.join(' ')} --legacy-peer-deps`;
      console.log(`Running: ${legacyCommand}\n`);
      
      execSync(legacyCommand, { stdio: 'inherit' });
      console.log('\n✅ ML dependencies installed with legacy peer deps!');
      
    } catch (legacyError) {
      console.log('\n⚠️ Trying minimal fallback installation...');
      
      try {
        const fallbackCommand = `npm install ${fallbackDependencies.join(' ')} --legacy-peer-deps`;
        console.log(`Running: ${fallbackCommand}\n`);
        
        execSync(fallbackCommand, { stdio: 'inherit' });
        console.log('\n✅ Minimal ML dependencies installed successfully!');
        
      } catch (fallbackError) {
        console.error('\n❌ All installation attempts failed');
        console.log('\n💡 The system will use enhanced fallback detection');
        console.log('   • Smart image analysis algorithms');
        console.log('   • Pattern recognition for suspicious objects');
        console.log('   • Focus and face detection using computer vision');
        console.log('\n🔧 Manual installation:');
        console.log('   npm install @tensorflow/tfjs --legacy-peer-deps');
        console.log('   npm install @tensorflow-models/coco-ssd --legacy-peer-deps');
        return;
      }
    }
  }

  console.log('\n🎯 AI Detection Features Available:');
  console.log('   • Real-time face detection');
  console.log('   • Object detection (80+ classes)');
  console.log('   • Focus and gaze tracking');
  console.log('   • Eye closure detection');
  console.log('   • Multiple face detection');
  console.log('   • Enhanced fallback algorithms');

  // Create ML configuration file
  createMLConfig();

  console.log('\n📋 Next Steps:');
  console.log('   1. Import DetectionEngine in your components');
  console.log('   2. Use DetectionEngineTest for comprehensive testing');
  console.log('   3. Check docs/AI_DETECTION_SYSTEM.md for documentation');
};

const createMLConfig = () => {
  const mlConfig = {
    models: {
      faceDetection: {
        enabled: true,
        model: 'mediapipe_face_mesh',
        options: {
          maxFaces: 3,
          refineLandmarks: true,
          minDetectionConfidence: 0.7,
          minTrackingConfidence: 0.7
        }
      },
      objectDetection: {
        enabled: true,
        model: 'coco_ssd',
        options: {
          base: 'lite_mobilenet_v2',
          maxDetections: 10,
          minScore: 0.6
        }
      }
    },
    detection: {
      intervals: {
        face: 200,
        object: 1000
      },
      thresholds: {
        faceAbsent: 10000,
        focusLost: 5000,
        eyeClosure: 3000,
        objectConfidence: 0.6
      }
    },
    performance: {
      enableWebGL: true,
      enableCPUFallback: true,
      maxMemoryUsage: 512
    }
  };

  const configPath = path.join(process.cwd(), 'ml-config.json');
  fs.writeFileSync(configPath, JSON.stringify(mlConfig, null, 2));
  console.log(`   📄 ML configuration saved to ml-config.json`);
};

const main = () => {
  checkIfInFrontendDir();

  console.log('This will install the following ML packages:');
  dependencies.forEach(dep => console.log(`  • ${dep}`));
  console.log('\n🚀 AI Detection Features:');
  console.log('   • Real-time face detection with BlazeFace');
  console.log('   • Object detection with COCO-SSD (80+ classes)');
  console.log('   • Focus and gaze tracking algorithms');
  console.log('   • Eye closure and drowsiness detection');
  console.log('   • Multiple face detection and tracking');
  console.log('   • Enhanced computer vision fallbacks');
  console.log('\nThese packages provide advanced AI detection capabilities.');
  console.log('If installation fails, the system will use enhanced fallback detection.\n');

  // Check if running in CI or with --yes flag
  const autoInstall = process.argv.includes('--yes') || process.env.CI;

  if (autoInstall) {
    installDependencies();
  } else {
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    rl.question('Do you want to install ML dependencies? (y/N): ', (answer) => {
      rl.close();

      if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
        installDependencies();
      } else {
        console.log('\n📋 Skipping ML dependencies installation');
        console.log('💡 The system will use enhanced fallback detection');
        console.log('   You can run this script later to add ML capabilities');
      }
    });
  }
};

if (require.main === module) {
  main();
}

module.exports = { installDependencies, dependencies };