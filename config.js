/**
 * Central Configuration File
 * Change URLs here and they will apply everywhere
 */

const config = {
  // Environment settings
  NODE_ENV: process.env.NODE_ENV || 'development',
  
  // Server URLs - Change these as needed
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:8001',
  BACKEND_URL: process.env.BACKEND_URL || 'http://localhost:8000',
  
  // Alternative URLs for production/remote access
  FRONTEND_URL_REMOTE: process.env.FRONTEND_URL_REMOTE || 'http://10.183.82.185:8001',
  BACKEND_URL_REMOTE: process.env.BACKEND_URL_REMOTE || 'http://10.183.82.185:8000',
  
  // Ports
  FRONTEND_PORT: process.env.FRONTEND_PORT || 8001,
  BACKEND_PORT: process.env.BACKEND_PORT || 8000,
  
  // CORS allowed origins (both local and remote)
  getAllowedOrigins: function() {
    return [
      this.FRONTEND_URL,
      this.FRONTEND_URL_REMOTE,
      // Add any additional origins here
    ].filter(Boolean);
  },
  
  // Get API base URL
  getApiUrl: function() {
    return `${this.BACKEND_URL}/api`;
  },
  
  // Get Socket URL
  getSocketUrl: function() {
    return this.BACKEND_URL;
  }
};

module.exports = config;