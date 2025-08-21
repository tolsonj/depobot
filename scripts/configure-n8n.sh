#!/bin/bash
# scripts/configure-n8n.sh
# Script to configure n8n with required API credentials

# Check if .env file exists
if [ ! -f .env ]; then
  echo "Error: .env file not found. Please copy .env.example to .env and fill in your credentials."
  exit 1
fi

# Source the environment variables
source .env

# Check if n8n is running
n8n_status=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:5678/health)

if [ "$n8n_status" != "200" ]; then
  echo "Error: n8n is not running. Please start n8n with 'docker-compose up -d' first."
  exit 1
fi

echo "Configuring n8n credentials..."

# Create or update Gmail OAuth2 credentials
echo "Setting up Gmail API credentials..."
curl -X POST http://localhost:5678/credentials \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"Gmail API\",
    \"type\": \"oAuth2Api\",
    \"data\": {
      \"clientId\": \"$GMAIL_CLIENT_ID\",
      \"clientSecret\": \"$GMAIL_CLIENT_SECRET\",
      \"accessTokenUrl\": \"https://oauth2.googleapis.com/token\",
      \"authUrl\": \"https://accounts.google.com/o/oauth2/auth\",
      \"authQueryParameters\": \"\",
      \"authentication\": \"body\",
      \"scope\": \"https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.labels\"
    },
    \"nodesAccess\": [
      {
        \"nodeType\": \"n8n-nodes-base.gmail\",
        \"date\": \"$(date -u +\"%Y-%m-%dT%H:%M:%S.000Z\")\"
      }
    ]
  }"

# Create or update Gemini AI API key
echo "Setting up Gemini AI API key..."
curl -X POST http://localhost:5678/credentials \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"Gemini AI API\",
    \"type\": \"httpHeaderAuth\",
    \"data\": {
      \"name\": \"x-goog-api-key\",
      \"value\": \"$GEMINI_API_KEY\"
    },
    \"nodesAccess\": [
      {
        \"nodeType\": \"n8n-nodes-base.httpRequest\",
        \"date\": \"$(date -u +\"%Y-%m-%dT%H:%M:%S.000Z\")\"
      }
    ]
  }"

echo "Configuration completed successfully!"
echo "You can now import the workflows from the n8n-workflows directory."
