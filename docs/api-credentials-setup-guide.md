# API Credentials Setup Guide

This guide explains how to obtain and configure the necessary API credentials for the DepoBot Framework.

## Gmail API Setup

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Navigate to "APIs & Services" > "Dashboard"
4. Click "Enable APIs and Services" and search for "Gmail API"
5. Enable the Gmail API
6. Go to "Credentials" and create an OAuth 2.0 Client ID
   - Application type: Web application
   - Authorized redirect URIs: Add `http://localhost:5678/oauth/callback`
7. Note down the Client ID and Client Secret
8. To generate a refresh token:
   - Use the OAuth 2.0 Playground: https://developers.google.com/oauthplayground/
   - Set up the OAuth 2.0 Playground to use your client ID and secret
   - Select the Gmail API scopes: `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/gmail.send`, `https://www.googleapis.com/auth/gmail.labels`
   - Authorize the APIs and exchange the authorization code for tokens
   - Copy the refresh token

## Gemini AI API Setup

1. Go to the [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Log in with your Google account
3. Click "Create API Key"
4. Copy the generated API key
5. Set the model version according to your needs (default: gemini-1.0-pro)

## n8n API Key

1. Open your n8n instance (http://localhost:5678)
2. Go to Settings > API
3. Enable API access
4. Generate an API key
5. Copy the API key

## Configuring .env File

1. Copy the `.env.example` file to `.env`
2. Fill in all the credentials you obtained from the steps above
3. Make sure to set a secure database password
4. Adjust any other settings as needed for your environment

## Security Notes

- Keep your API keys and credentials secure
- Do not commit the `.env` file to version control
- Restrict API access to only the required scopes
- Consider using environment-specific credentials for development and production
