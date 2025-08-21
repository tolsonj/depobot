
// BasicGmailTest.js - A minimal Gmail API test
require('dotenv').config();
const { google } = require('googleapis');

// Print the versions we're using
console.log('Node.js version:', process.version);
console.log('Googleapis version:', require('googleapis/package.json').version);

// Get credentials from environment variables
const credentials = {
  clientId: process.env.GMAIL_API_CLIENT_ID,
  clientSecret: process.env.GMAIL_API_CLIENT_SECRET,
  refreshToken: process.env.GMAIL_API_REFRESH_TOKEN
};

console.log('Testing with:');
console.log('- Client ID:', credentials.clientId.substring(0, 10) + '...');
console.log('- Refresh Token:', credentials.refreshToken.substring(0, 10) + '...');

// Create an OAuth2 client
const auth = new google.auth.OAuth2(
  credentials.clientId,
  credentials.clientSecret,
  'https://developers.google.com/oauthplayground'
);

// Set up the credentials
auth.setCredentials({
  refresh_token: credentials.refreshToken
});

// Create the Gmail client
const gmail = google.gmail({ version: 'v1', auth });

// A simple function to get the user profile
function getUserProfile() {
  return new Promise((resolve, reject) => {
    gmail.users.getProfile(
      { userId: 'me' },
      (err, res) => {
        if (err) return reject(err);
        resolve(res);
      }
    );
  });
}

// Run the test using the callback pattern instead of async/await
console.log('Testing Gmail API connection...');
getUserProfile()
  .then(response => {
    console.log('SUCCESS! Connected to Gmail API');
    console.log('Email address:', response.data.emailAddress);
    console.log('Message count:', response.data.messagesTotal);
  })
  .catch(error => {
    console.error('FAILED to connect to Gmail API');
    console.error('Error message:', error.message);
    
    if (error.response) {
      console.error('Error details:', JSON.stringify(error.response.data, null, 2));
    }
    
    // Provide more debugging info
    console.log('\nPlease check:');
    console.log('1. Your refresh token is valid and not expired');
    console.log('2. Gmail API is enabled in your Google Cloud Console');
    console.log('3. Your OAuth client has the correct redirect URIs configured');
  });
