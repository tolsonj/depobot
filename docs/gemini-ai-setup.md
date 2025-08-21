# Gemini AI Setup Guide

This guide will help you set up Google Gemini AI integration for the DepoBot Framework to enable intelligent email parsing and content analysis.

## Prerequisites

- A Google account
- Access to Google AI Studio
- Basic understanding of AI/ML concepts

## Step 1: Access Google AI Studio

1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with your Google account
3. Accept the terms of service if prompted

## Step 2: Create an API Key

1. In Google AI Studio, click on "Get API key" or "Create API Key"
2. Choose "Create API Key in new project" or select an existing project
3. Give your API key a name (e.g., "DepoBot Gemini AI")
4. Click "Create API Key"
5. Copy the generated API key (it will look like: `AIzaSyC...`)

**Important**: Keep your API key secure and never share it publicly.

## Step 3: Configure Environment Variables

Add the following variables to your `.env` file:

```env
# Gemini AI Configuration
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL_NAME=gemini-1.5-flash
GEMINI_MAX_TOKENS=8192
GEMINI_TEMPERATURE=0.1
```

### Configuration Options

- **GEMINI_API_KEY**: Your Google AI Studio API key (required)
- **GEMINI_MODEL_NAME**: The model to use (default: `gemini-1.5-flash`)
  - `gemini-1.5-flash`: Fast, efficient model for most tasks
  - `gemini-1.5-pro`: More powerful model for complex tasks
  - `gemini-1.0-pro`: Legacy model
- **GEMINI_MAX_TOKENS**: Maximum output tokens (default: 8192)
- **GEMINI_TEMPERATURE**: Controls randomness (0.0-1.0, default: 0.1)
  - Lower values = more deterministic responses
  - Higher values = more creative responses

## Step 4: Test the Configuration

Run the Gemini AI service test to verify your setup:

```bash
node scripts/test-gemini-service.js
```

You should see output indicating successful authentication and email parsing.

## Features

### Email Parsing

The Gemini AI service can extract structured information from deposition request emails:

- **Case Information**: Case number, case name
- **Participant Details**: Deponent name, role, contact information
- **Scheduling Information**: Date ranges, preferred dates, location preferences
- **Contact Information**: Requesting attorney, law firm, phone numbers, emails
- **Special Requirements**: Accommodations, equipment needs
- **Urgency Assessment**: Based on language and context

### Participant Extraction

Automatically identifies and categorizes participants mentioned in emails:

- **Attorneys**: Plaintiff's attorney, defense attorney, etc.
- **Witnesses**: Expert witnesses, fact witnesses
- **Support Staff**: Court reporters, interpreters, etc.
- **Contact Information**: Email addresses, phone numbers, law firms

### Email Validation

Assesses the completeness of deposition request emails:

- **Required Fields**: Case info, participant info, scheduling info, contact info
- **Quality Scoring**: Rates the quality of each information category
- **Recommendations**: Suggests improvements for incomplete requests
- **Missing Fields**: Identifies critical missing information

### Content Summarization

Generates concise, professional summaries of email content:

- **Key Points**: Main purpose and important details
- **Action Items**: Next steps and required actions
- **Important Dates**: Deadlines and scheduling information
- **Contact Information**: Relevant contact details

## API Usage and Quotas

### Rate Limits

- **Requests per minute**: Varies by model and project tier
- **Tokens per request**: Up to 8192 output tokens (configurable)
- **Concurrent requests**: Limited by your project quota

### Cost Considerations

- **Free Tier**: Includes generous free usage
- **Paid Tier**: Pay-as-you-go pricing for additional usage
- **Token-based billing**: Charges based on input and output tokens

### Best Practices

1. **Efficient Prompting**: Use clear, specific prompts to minimize token usage
2. **Error Handling**: Implement retry logic for rate limit errors
3. **Caching**: Cache responses when appropriate to reduce API calls
4. **Monitoring**: Track usage to stay within quotas and budgets

## Troubleshooting

### Common Issues

1. **"API key not configured" Error**
   - Verify `GEMINI_API_KEY` is set in your `.env` file
   - Check that the API key is valid and not expired

2. **"Rate limit exceeded" Error**
   - Implement exponential backoff retry logic
   - Consider upgrading your project tier
   - Reduce request frequency

3. **"Model not available" Error**
   - Verify the model name is correct
   - Check if the model is available in your region
   - Consider using a different model

4. **"Invalid response format" Error**
   - Check the AI response parsing logic
   - Verify the prompt is generating valid JSON
   - Review the error handling in the service

### Performance Optimization

1. **Batch Processing**: Process multiple emails in batches when possible
2. **Async Processing**: Use async/await for non-blocking operations
3. **Connection Pooling**: Reuse API connections when possible
4. **Response Caching**: Cache similar requests to reduce API calls

## Security Considerations

1. **API Key Protection**
   - Never commit API keys to version control
   - Use environment variables for configuration
   - Rotate API keys regularly

2. **Data Privacy**
   - Be aware of what data is sent to Google's servers
   - Consider data retention policies
   - Implement appropriate logging and monitoring

3. **Access Control**
   - Limit API key permissions to necessary scopes
   - Monitor API usage for unusual patterns
   - Implement proper authentication and authorization

## Integration with DepoBot Framework

The Gemini AI service integrates with other framework components:

- **Gmail Service**: Processes emails retrieved from Gmail
- **Data Models**: Stores parsed information in the database
- **Workflow Engine**: Triggers automated responses based on parsed data
- **Logging System**: Provides detailed logs for debugging and monitoring

## Next Steps

Once Gemini AI is configured, you can:

1. **Test Email Processing**: Process real deposition request emails
2. **Customize Prompts**: Adjust prompts for your specific use case
3. **Implement Workflows**: Create automated responses based on parsed data
4. **Monitor Performance**: Track accuracy and performance metrics
5. **Scale Up**: Increase usage as your needs grow

## Support

If you encounter issues:

1. Check the [Google AI Studio documentation](https://ai.google.dev/docs)
2. Review the [Gemini API reference](https://ai.google.dev/api/gemini-api)
3. Check the application logs for detailed error messages
4. Verify your API key and project settings in Google Cloud Console
