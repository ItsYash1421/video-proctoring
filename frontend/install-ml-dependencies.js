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

const dependencies = [
  '@tensorflow/tfjs',
  '@tensorflow-models/blazeface',
  '@tensorflow-models/coco-ssd',
  '@tensorflow-models/handpose'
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

const installDependencies = () => {
  console.log('📦 Installing TensorFlow.js and AI models...');
  console.log('This may take a few minutes...\n');
  
  try {
    const command = `npm install ${dependencies.join(' ')}`;
    console.log(`Running: ${command}\n`);
    
    execSync(command, { stdio: 'inherit' });
    
    console.log('\n✅ ML dependencies installed successfully!');
    console.log('\n🎯 Enhanced AI Detection Features Now Available:');
    console.log('   • Real-time face detection with BlazeFace');
    console.log('   • Object detection with COCO-SSD');
    console.log('   • Hand gesture recognition with MediaPipe');
    console.log('   • Improved accuracy and performance');
    
  } catch (error) {
    console.error('\n❌ Installation failed:', error.message);
    console.log('\n💡 Fallback: The system will use enhanced fallback detection');
    console.log('   • Smart image analysis algorithms');
    console.log('   • Pattern recognition for suspicious objects');
    console.log('   • Focus and face detection using computer vision');
    process.exit(1);
  }
};

const main = () => {
  checkIfInFrontendDir();
  
  console.log('This will install the following packages:');
  dependencies.forEach(dep => console.log(`  • ${dep}`));
  console.log('\nThese packages are optional but provide enhanced AI detection capabilities.');
  console.log('If not installed, the system will use smart fallback detection.\n');
  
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