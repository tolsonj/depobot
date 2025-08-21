# Gmail API Setup Guide

This guide will help you set up Gmail API credentials for the DepoBot Framework to enable email polling and processing.

## Prerequisites

- A Google account
- Access to Google Cloud Console
- Basic understanding of OAuth 2.0

## Step 1: Create a Google Cloud Project

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Click on the project dropdown at the top of the page
3. Click "New Project"
4. Enter a project name (e.g., "DepoBot Framework")
5. Click "Create"

## Step 2: Enable the Gmail API

1. In your new project, go to the [APIs & Services > Library](https://console.cloud.google.com/apis/library)
2. Search for "Gmail API"
3. Click on "Gmail API" from the results
4. Click "Enable"

## Step 3: Create OAuth 2.0 Credentials

1. Go to [APIs & Services > Credentials](https://console.cloud.google.com/apis/credentials)
2. Click "Create Credentials" > "OAuth client ID"
3. If prompted, configure the OAuth consent screen:
   - Choose "External" user type
   - Fill in the required fields (App name, User support email, Developer contact information)
   - Add scopes: `https://www.googleapis.com/auth/gmail.readonly` and `https://www.googleapis.com/auth/gmail.modify`
   - Add test users (your email address)
   - Save and continue

4. Create the OAuth client ID:
   - Application type: "Desktop application"
   - Name: "DepoBot Gmail Client"
   - Click "Create"

5. Download the credentials file (JSON format)

## Step 4: Get Refresh Token

### Option A: Using the Provided Script

1. Create a file called `get-gmail-token.js` in your project root:

```javascript
const { google } = require('googleapis');
const readline = require('readline');

// Replace with your actual client ID and client secret
const CLIENT_ID = 'your_client_id_here';
const CLIENT_SECRET = 'your_client_secret_here';

const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, 'http://localhost:3000/oauth2callback');

const scopes = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.modify'
];

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: scopes,
});

console.log('Authorize this app by visiting this url:', authUrl);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question('Enter the code from that page here: ', (code) => {
  oauth2Client.getToken(code, (err, tokens) => {
    if (err) return console.error('Error retrieving access token', err);
    console.log('Refresh Token:', tokens.refresh_token);
    rl.close();
  });
});
```

2. Install dependencies: `npm install googleapis`
3. Update the script with your actual client ID and client secret
4. Run the script: `node get-gmail-token.js`
5. Follow the authorization flow and copy the refresh token

### Option B: Using Google's OAuth 2.0 Playground

1. Go to [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground/)
2. Click the settings icon (⚙️) in the top right
3. Check "Use your own OAuth credentials"
4. Enter your OAuth client ID and client secret
5. Close the settings
6. Scroll down and select "Gmail API v1"
7. Select the scopes you need:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.modify`
8. Click "Authorize APIs"
9. Sign in with your Google account
10. Click "Exchange authorization code for tokens"
11. Copy the refresh token from the response

## Step 5: Configure Environment Variables

Add the following variables to your `.env` file:

```env
# Gmail API Credentials
GMAIL_API_CLIENT_ID=your_client_id_here
GMAIL_API_CLIENT_SECRET=your_client_secret_here
GMAIL_API_REFRESH_TOKEN=your_refresh_token_here
```

## Step 6: Test the Configuration

Run the Gmail service test to verify your setup:

```bash
node scripts/test-gmail-service.js
```

You should see output indicating successful authentication and email retrieval.

## Troubleshooting

### Common Issues

1. **"Invalid Credentials" Error**
   - Verify your client ID and client secret are correct
   - Ensure you're using the right project in Google Cloud Console

2. **"Refresh Token Invalid" Error**
   - Generate a new refresh token
   - Ensure you're using the correct Google account

3. **"Insufficient Permissions" Error**
   - Make sure you've enabled the Gmail API
   - Verify the OAuth consent screen is configured correctly
   - Check that your email is added as a test user

4. **"Quota Exceeded" Error**
   - Gmail API has daily quotas
   - Consider implementing rate limiting in your application

### Security Best Practices

1. **Never commit credentials to version control**
   - Keep your `.env` file in `.gitignore`
   - Use environment variables in production

2. **Use service accounts for production**
   - For production applications, consider using service accounts instead of OAuth 2.0
   - Service accounts provide more secure, long-term access

3. **Regularly rotate credentials**
   - Periodically regenerate your refresh tokens
   - Monitor for any suspicious activity

## API Quotas and Limits

- **Daily quota**: 1 billion queries per day per project
- **Per-user rate limit**: 250 queries per second per user
- **Per-user daily quota**: 1 billion queries per day per user

## Next Steps

Once Gmail API is configured, you can:

1. Test email polling functionality
2. Integrate with the email processing workflow
3. Set up automated email monitoring
4. Configure email labeling and organization

## Support

If you encounter issues:

1. Check the [Gmail API documentation](https://developers.google.com/gmail/api)
2. Review the [Google Cloud Console](https://console.cloud.google.com/) for quota and usage information
3. Check the application logs for detailed error messages
