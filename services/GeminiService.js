/**
 * Gemini AI Service
 * Handles Google Gemini AI integration for email parsing and content analysis
 */

// Polyfill fetch and Headers for Node.js v16
require('isomorphic-fetch');

const { GoogleGenerativeAI } = require('@google/generative-ai');
const { logger } = require('../config/logging-config');

class GeminiService {
    constructor() {
        this.genAI = null;
        this.model = null;
        this.isInitialized = false;

        // Gemini AI configuration
        this.apiKey = process.env.GEMINI_API_KEY;
        this.modelName = process.env.GEMINI_MODEL_NAME || 'gemini-1.5-flash';
        this.maxTokens = parseInt(process.env.GEMINI_MAX_TOKENS) || 8192;
        this.temperature = parseFloat(process.env.GEMINI_TEMPERATURE) || 0.1;
    }

    /**
     * Initialize Gemini AI service
     */
    async initialize() {
        try {
            logger.info('Initializing Gemini AI service...');

            // Check if API key is available
            if (!this.apiKey) {
                throw new Error('Gemini API key not configured. Please set GEMINI_API_KEY environment variable.');
            }

            // Initialize Google Generative AI
            this.genAI = new GoogleGenerativeAI(this.apiKey);

            // Get the model
            this.model = this.genAI.getGenerativeModel({
                model: this.modelName,
                generationConfig: {
                    maxOutputTokens: this.maxTokens,
                    temperature: this.temperature,
                },
            });

            // Test the connection
            await this.testConnection();

            this.isInitialized = true;
            logger.info('Gemini AI service initialized successfully', {
                model: this.modelName,
                maxTokens: this.maxTokens,
                temperature: this.temperature
            });

            return true;

        } catch (error) {
            logger.error('Failed to initialize Gemini AI service', { error: error.message });
            throw error;
        }
    }

    /**
     * Test Gemini AI connection
     */
    async testConnection() {
        try {
            const result = await this.model.generateContent('Hello, this is a test message.');
            const response = await result.response;
            const text = response.text();

            logger.info('Gemini AI connection test successful', {
                responseLength: text.length,
                model: this.modelName
            });

            return text;

        } catch (error) {
            logger.error('Gemini AI connection test failed', { error: error.message });
            throw error;
        }
    }

    /**
     * Parse email content for deposition request information
     */
    async parseDepositionEmail(emailData) {
        try {
            if (!this.isInitialized) {
                throw new Error('Gemini AI service not initialized. Call initialize() first.');
            }

            logger.info('Parsing deposition email', {
                emailId: emailData.id,
                subject: emailData.subject,
                from: emailData.from
            });

            const prompt = this.buildDepositionEmailPrompt(emailData);
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const parsedData = this.parseAIResponse(response.text());

            logger.info('Email parsing completed', {
                emailId: emailData.id,
                extractedFields: Object.keys(parsedData).length
            });

            return parsedData;

        } catch (error) {
            logger.error('Failed to parse deposition email', {
                emailId: emailData.id,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Build prompt for deposition email parsing
     */
    buildDepositionEmailPrompt(emailData) {
        return `
You are an AI assistant specialized in parsing legal deposition request emails. Analyze the following email and extract structured information about the deposition request.

Email Details:
- Subject: ${emailData.subject || 'No subject'}
- From: ${emailData.from || 'Unknown sender'}
- Date: ${emailData.date || 'Unknown date'}
- Body: ${emailData.body || 'No body content'}

Please extract the following information and return it as a JSON object:

{
  "is_deposition_request": boolean,
  "confidence_score": number (0-1),
  "case_number": string or null,
  "case_name": string or null,
  "deponent_name": string or null,
  "deponent_role": string or null,
  "requesting_firm": string or null,
  "requesting_attorney": string or null,
  "requesting_email": string or null,
  "requesting_phone": string or null,
  "date_range": {
    "start_date": string (YYYY-MM-DD) or null,
    "end_date": string (YYYY-MM-DD) or null,
    "preferred_dates": [string] or null
  },
  "location_preferences": [string] or null,
  "special_requirements": [string] or null,
  "participants": [
    {
      "name": string,
      "role": string,
      "email": string or null,
      "phone": string or null,
      "firm": string or null
    }
  ],
  "attachments": [string] or null,
  "urgency_level": string ("low", "medium", "high") or null,
  "estimated_duration": string or null,
  "notes": string or null,
  "extracted_emails": [string],
  "extracted_phone_numbers": [string],
  "extracted_dates": [string]
}

Guidelines:
1. Only mark as deposition request if the email clearly relates to scheduling a deposition
2. Extract all email addresses and phone numbers found in the content
3. Identify all participants mentioned in the email
4. Look for date ranges, preferred dates, and scheduling preferences
5. Identify the requesting law firm and attorney
6. Note any special requirements or accommodations needed
7. Assess urgency based on language used (urgent, ASAP, etc.)
8. If information is not available, use null values
9. Return only valid JSON - no additional text or explanations

Please analyze the email and return the JSON response:
`;
    }

    /**
     * Parse AI response and extract structured data
     */
    parseAIResponse(responseText) {
        try {
            // Try to extract JSON from the response
            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('No JSON found in AI response');
            }

            const parsedData = JSON.parse(jsonMatch[0]);

            // Validate required fields
            if (typeof parsedData.is_deposition_request !== 'boolean') {
                throw new Error('Invalid is_deposition_request field');
            }

            if (typeof parsedData.confidence_score !== 'number' ||
                parsedData.confidence_score < 0 ||
                parsedData.confidence_score > 1) {
                throw new Error('Invalid confidence_score field');
            }

            return parsedData;

        } catch (error) {
            logger.error('Failed to parse AI response', {
                responseText: responseText.substring(0, 500),
                error: error.message
            });

            // Return a safe default response
            return {
                is_deposition_request: false,
                confidence_score: 0.0,
                case_number: null,
                case_name: null,
                deponent_name: null,
                deponent_role: null,
                requesting_firm: null,
                requesting_attorney: null,
                requesting_email: null,
                requesting_phone: null,
                date_range: {
                    start_date: null,
                    end_date: null,
                    preferred_dates: null
                },
                location_preferences: null,
                special_requirements: null,
                participants: [],
                attachments: null,
                urgency_level: null,
                estimated_duration: null,
                notes: "Failed to parse email content",
                extracted_emails: [],
                extracted_phone_numbers: [],
                extracted_dates: []
            };
        }
    }

    /**
     * Extract participants from email content
     */
    async extractParticipants(emailData) {
        try {
            if (!this.isInitialized) {
                throw new Error('Gemini AI service not initialized. Call initialize() first.');
            }

            logger.info('Extracting participants from email', { emailId: emailData.id });

            const prompt = `
Analyze the following email and extract all participants mentioned. Focus on identifying people who will be involved in the deposition or legal proceedings.

Email Content:
${emailData.body || 'No content available'}

Return a JSON array of participants with the following structure:
[
  {
    "name": "Full Name",
    "role": "Role (e.g., Attorney, Deponent, Court Reporter, etc.)",
    "email": "email@domain.com" or null,
    "phone": "phone number" or null,
    "firm": "Law firm or organization" or null,
    "confidence": number (0-1)
  }
]

Guidelines:
1. Identify all people mentioned in the email
2. Determine their role in the deposition process
3. Extract contact information if available
4. Assign confidence scores based on clarity of information
5. Return only valid JSON array
`;

            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const participants = this.parseParticipantsResponse(response.text());

            logger.info('Participant extraction completed', {
                emailId: emailData.id,
                participantCount: participants.length
            });

            return participants;

        } catch (error) {
            logger.error('Failed to extract participants', {
                emailId: emailData.id,
                error: error.message
            });
            return [];
        }
    }

    /**
     * Parse participants response
     */
    parseParticipantsResponse(responseText) {
        try {
            const jsonMatch = responseText.match(/\[[\s\S]*\]/);
            if (!jsonMatch) {
                return [];
            }

            const participants = JSON.parse(jsonMatch[0]);

            // Validate participants array
            if (!Array.isArray(participants)) {
                return [];
            }

            return participants.filter(participant =>
                participant &&
                typeof participant.name === 'string' &&
                participant.name.trim().length > 0
            );

        } catch (error) {
            logger.error('Failed to parse participants response', { error: error.message });
            return [];
        }
    }

    /**
     * Validate email content for required fields
     */
    async validateEmailContent(emailData) {
        try {
            if (!this.isInitialized) {
                throw new Error('Gemini AI service not initialized. Call initialize() first.');
            }

            logger.info('Validating email content', { emailId: emailData.id });

            const prompt = `
Analyze the following email to determine if it contains all required information for a deposition request.

Email Content:
${emailData.body || 'No content available'}

Required fields for a complete deposition request:
1. Case number or case name
2. Deponent name
3. Requesting attorney or law firm
4. Date range or preferred dates
5. Contact information (email or phone)

Return a JSON object with validation results:
{
  "is_complete": boolean,
  "missing_fields": [string],
  "validation_score": number (0-1),
  "recommendations": [string],
  "field_quality": {
    "case_info": number (0-1),
    "participant_info": number (0-1),
    "scheduling_info": number (0-1),
    "contact_info": number (0-1)
  }
}

Guidelines:
1. Assess completeness of information
2. Identify missing critical fields
3. Provide specific recommendations for improvement
4. Rate quality of each information category
5. Return only valid JSON
`;

            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const validation = this.parseValidationResponse(response.text());

            logger.info('Email validation completed', {
                emailId: emailData.id,
                isComplete: validation.is_complete,
                validationScore: validation.validation_score
            });

            return validation;

        } catch (error) {
            logger.error('Failed to validate email content', {
                emailId: emailData.id,
                error: error.message
            });

            return {
                is_complete: false,
                missing_fields: ['validation_failed'],
                validation_score: 0.0,
                recommendations: ['Failed to validate email content'],
                field_quality: {
                    case_info: 0.0,
                    participant_info: 0.0,
                    scheduling_info: 0.0,
                    contact_info: 0.0
                }
            };
        }
    }

    /**
     * Parse validation response
     */
    parseValidationResponse(responseText) {
        try {
            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('No JSON found in validation response');
            }

            return JSON.parse(jsonMatch[0]);

        } catch (error) {
            logger.error('Failed to parse validation response', { error: error.message });

            return {
                is_complete: false,
                missing_fields: ['parsing_failed'],
                validation_score: 0.0,
                recommendations: ['Failed to parse validation response'],
                field_quality: {
                    case_info: 0.0,
                    participant_info: 0.0,
                    scheduling_info: 0.0,
                    contact_info: 0.0
                }
            };
        }
    }

    /**
     * Generate summary of email content
     */
    async generateEmailSummary(emailData) {
        try {
            if (!this.isInitialized) {
                throw new Error('Gemini AI service not initialized. Call initialize() first.');
            }

            logger.info('Generating email summary', { emailId: emailData.id });

            const prompt = `
Summarize the following email in a concise, professional manner. Focus on the key points and action items.

Email Content:
${emailData.body || 'No content available'}

Generate a summary that includes:
1. Main purpose of the email
2. Key information extracted
3. Action items or next steps
4. Important dates or deadlines
5. Contact information

Keep the summary under 200 words and use clear, professional language.
`;

            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const summary = response.text().trim();

            logger.info('Email summary generated', {
                emailId: emailData.id,
                summaryLength: summary.length
            });

            return summary;

        } catch (error) {
            logger.error('Failed to generate email summary', {
                emailId: emailData.id,
                error: error.message
            });
            return 'Failed to generate summary';
        }
    }

    /**
     * Get service status
     */
    getStatus() {
        return {
            isInitialized: this.isInitialized,
            modelName: this.modelName,
            maxTokens: this.maxTokens,
            temperature: this.temperature,
            hasApiKey: !!this.apiKey
        };
    }

    /**
     * Cleanup resources
     */
    async cleanup() {
        this.isInitialized = false;
        this.genAI = null;
        this.model = null;
        logger.info('Gemini AI service cleaned up');
    }
}

module.exports = GeminiService;
