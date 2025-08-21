// config/system-config.js

/**
 * System Configuration for DepoBot Framework
 * Contains API credentials and system settings
 */

// Load environment variables
require('dotenv').config();

const config = {
  // Gmail API configuration
  gmail: {
    clientId: process.env.GMAIL_API_CLIENT_ID,
    clientSecret: process.env.GMAIL_API_CLIENT_SECRET,
    redirectUri: process.env.GMAIL_REDIRECT_URI || 'http://localhost:5678/oauth/callback',
    refreshToken: process.env.GMAIL_API_REFRESH_TOKEN,
    monitoredAccount: process.env.GMAIL_MONITORED_ACCOUNT || 'depo-requests@yourdomain.com',
    pollingInterval: parseInt(process.env.GMAIL_POLLING_INTERVAL || '300', 10), // seconds
  },
  
  // Gemini AI configuration
  gemini: {
    apiKey: process.env.GEMINI_AI_API_KEY,
    modelVersion: process.env.GEMINI_MODEL_VERSION || 'gemini-1.0-pro',
    maxTokens: parseInt(process.env.GEMINI_MAX_TOKENS || '2048', 10),
    temperature: parseFloat(process.env.GEMINI_TEMPERATURE || '0.2'),
  },
  
  // n8n configuration
  n8n: {
    protocol: process.env.N8N_PROTOCOL || 'http',
    host: process.env.N8N_HOST || 'localhost',
    port: process.env.N8N_PORT || '5678',
    baseUrl: `${process.env.N8N_PROTOCOL || 'http'}://${process.env.N8N_HOST || 'localhost'}:${process.env.N8N_PORT || '5678'}`,
    apiKey: process.env.N8N_API_KEY,
  },
  
  // Database configuration
  database: {
    n8n: {
      host: 'postgres',
      port: 5432,
      database: process.env.DB_POSTGRESDB_DATABASE || 'n8n',
      user: process.env.DB_POSTGRESDB_USER || 'n8n',
      password: process.env.DB_POSTGRESDB_PASSWORD || 'n8n',
    },
    depobot: {
      host: 'postgres',
      port: 5432,
      database: process.env.DEPOBOT_DB_DATABASE || 'depobot',
      user: process.env.DEPOBOT_DB_USER || 'depobot',
      password: process.env.DEPOBOT_DB_PASSWORD || 'depobot_password',
    }
  },
  
  // System settings
  system: {
    environment: process.env.NODE_ENV || 'development',
    logLevel: process.env.LOG_LEVEL || 'info',
    reminderIntervals: [24, 48, 72], // hours before sending reminders
  }
};

module.exports = config;
