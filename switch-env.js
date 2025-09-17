#!/usr/bin/env node

/**
 * Environment Switcher Script
 * Usage: node switch-env.js [local|remote]
 */

const fs = require('fs');
const path = require('path');

const environments = {
  local: {
    FRONTEND_URL: 'http://localhost:8001',
    BACKEND_URL: 'http://localhost:8000',
    NEXT_PUBLIC_API_URL: 'http://localhost:8000',
    NEXT_PUBLIC_SOCKET_URL: 'http://localhost:8000',
    NEXT_PUBLIC_FRONTEND_URL: 'http://localhost:8001'
  },
  remote: {
    FRONTEND_URL: 'http://10.183.82.185:8001',
    BACKEND_URL: 'http://10.183.82.185:8000',
    NEXT_PUBLIC_API_URL: 'http://10.183.82.185:8000',
    NEXT_PUBLIC_SOCKET_URL: 'http://10.183.82.185:8000',
    NEXT_PUBLIC_FRONTEND_URL: 'http://10.183.82.185:8001'
  }
};

function updateEnvFile(filePath, envVars) {
  let content = '';
  
  if (fs.existsSync(filePath)) {
    content = fs.readFileSync(filePath, 'utf8');
  }
  
  // Update or add each environment variable
  Object.entries(envVars).forEach(([key, value]) => {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    const newLine = `${key}=${value}`;
    
    if (regex.test(content)) {
      content = content.replace(regex, newLine);
    } else {
      content += content.endsWith('\n') ? newLine + '\n' : '\n' + newLine + '\n';
    }
  });
  
  fs.writeFileSync(filePath, content);
}

function switchEnvironment(env) {
  if (!environments[env]) {
    console.error(`❌ Invalid environment: ${env}`);
    console.log('Available environments: local, remote');
    process.exit(1);
  }
  
  const config = environments[env];
  
  console.log(`🔄 Switching to ${env} environment...`);
  
  // Update root .env file
  updateEnvFile('.env', {
    FRONTEND_URL: config.FRONTEND_URL,
    BACKEND_URL: config.BACKEND_URL
  });
  
  // Update frontend .env.local file
  updateEnvFile('frontend/.env.local', {
    NEXT_PUBLIC_API_URL: config.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SOCKET_URL: config.NEXT_PUBLIC_SOCKET_URL,
    NEXT_PUBLIC_FRONTEND_URL: config.NEXT_PUBLIC_FRONTEND_URL
  });
  
  console.log(`✅ Successfully switched to ${env} environment!`);
  console.log('\n📋 Current configuration:');
  console.log(`   Frontend: ${config.FRONTEND_URL}`);
  console.log(`   Backend:  ${config.BACKEND_URL}`);
  console.log(`   API:      ${config.NEXT_PUBLIC_API_URL}`);
  console.log(`   Socket:   ${config.NEXT_PUBLIC_SOCKET_URL}`);
  
  console.log('\n🚀 Next steps:');
  console.log('   1. Restart your backend server');
  console.log('   2. Restart your frontend development server');
}

// Get command line argument
const env = process.argv[2];

if (!env) {
  console.log('🔧 Environment Switcher');
  console.log('Usage: node switch-env.js [local|remote]');
  console.log('\nAvailable environments:');
  console.log('  local  - Use localhost URLs (for local development)');
  console.log('  remote - Use IP address URLs (for network access)');
  process.exit(0);
}

switchEnvironment(env);