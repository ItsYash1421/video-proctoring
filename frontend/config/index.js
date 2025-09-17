/**
 * Frontend Configuration
 * Uses environment variables with fallbacks
 */

const config = {
  // API Configuration
  API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api',
  SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:8000',
  
  // Frontend URL
  FRONTEND_URL: process.env.NEXT_PUBLIC_FRONTEND_URL || 'http://localhost:8001',
  
  // Environment
  NODE_ENV: process.env.NODE_ENV || 'development',
  
  // Helper functions
  getApiUrl: (endpoint = '') => {
    const baseUrl = config.API_URL.endsWith('/api') ? config.API_URL : `${config.API_URL}/api`;
    return endpoint ? `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}` : baseUrl;
  },
  
  getSocketUrl: () => config.SOCKET_URL,
};

export default config;