#!/usr/bin/env node

/**
 * Test script for Gemini AI Service
 * Verifies Gemini AI integration and email parsing functionality
 */

require('dotenv').config();
const GeminiService = require('../services/GeminiService');
const { logger } = require('../config/logging-config');

async function testGeminiService() {
    console.log('🧪 Testing Gemini AI Service...\n');

    const geminiService = new GeminiService();

    try {
        // Test 1: Check if API key is configured
        console.log('🤖 Test 1: Checking Gemini AI API key...');
        
        if (!geminiService.apiKey) {
            console.log('⚠️  Gemini AI API key not configured. Skipping authentication tests.');
            console.log('   To test Gemini AI integration, set the following environment variable:');
            console.log('   - GEMINI_API_KEY');
            console.log('\n   You can get an API key from Google AI Studio:');
            console.log('   https://makersuite.google.com/app/apikey');
            return;
        }

        console.log('✅ Gemini AI API key found');

        // Test 2: Initialize Gemini AI service
        console.log('\n🤖 Test 2: Initializing Gemini AI service...');
        await geminiService.initialize();
        console.log('✅ Gemini AI service initialized successfully');

        // Test 3: Test connection
        console.log('\n🤖 Test 3: Testing Gemini AI connection...');
        const testResponse = await geminiService.testConnection();
        console.log('✅ Gemini AI connection successful');
        console.log(`   Response: ${testResponse.substring(0, 100)}...`);

        // Test 4: Test email parsing with sample deposition email
        console.log('\n🤖 Test 4: Testing email parsing...');
        
        const sampleEmail = {
            id: 'test-email-001',
            subject: 'Deposition Request - Smith v. Johnson Case',
            from: 'attorney@lawfirm.com',
            date: '2024-01-15T10:30:00Z',
            body: `
Dear Deposition Coordinator,

I am writing to request a deposition for the case Smith v. Johnson (Case No. CV-2024-001234).

Deponent: Dr. Sarah Williams
Role: Expert Witness
Firm: Williams Medical Group

We would like to schedule the deposition for the week of February 15-22, 2024. 
Preferred dates are February 16, 17, or 18.

Location: Our office at 123 Main Street, Suite 100, Anytown, CA 90210
Estimated duration: 4-6 hours

Please contact me at attorney@lawfirm.com or (555) 123-4567 to confirm availability.

Additional participants:
- John Smith, Plaintiff's Attorney (john.smith@plaintifflaw.com)
- Mary Johnson, Court Reporter (mary@courtreporting.com)

Special requirements: Video recording equipment needed.

Thank you,
Jane Doe
Senior Partner
Doe & Associates Law Firm
(555) 123-4567
jane.doe@lawfirm.com
            `
        };

        const parsedData = await geminiService.parseDepositionEmail(sampleEmail);
        console.log('✅ Email parsing completed');
        console.log(`   Is Deposition Request: ${parsedData.is_deposition_request}`);
        console.log(`   Confidence Score: ${parsedData.confidence_score}`);
        console.log(`   Case Number: ${parsedData.case_number}`);
        console.log(`   Deponent: ${parsedData.deponent_name}`);
        console.log(`   Requesting Attorney: ${parsedData.requesting_attorney}`);
        console.log(`   Participants Found: ${parsedData.participants.length}`);

        // Test 5: Test participant extraction
        console.log('\n🤖 Test 5: Testing participant extraction...');
        const participants = await geminiService.extractParticipants(sampleEmail);
        console.log('✅ Participant extraction completed');
        console.log(`   Participants Found: ${participants.length}`);
        
        if (participants.length > 0) {
            console.log('   Sample participants:');
            participants.slice(0, 3).forEach((participant, index) => {
                console.log(`     ${index + 1}. ${participant.name} (${participant.role})`);
            });
        }

        // Test 6: Test email validation
        console.log('\n🤖 Test 6: Testing email validation...');
        const validation = await geminiService.validateEmailContent(sampleEmail);
        console.log('✅ Email validation completed');
        console.log(`   Is Complete: ${validation.is_complete}`);
        console.log(`   Validation Score: ${validation.validation_score}`);
        console.log(`   Missing Fields: ${validation.missing_fields.length}`);
        
        if (validation.recommendations.length > 0) {
            console.log('   Recommendations:');
            validation.recommendations.slice(0, 3).forEach((rec, index) => {
                console.log(`     ${index + 1}. ${rec}`);
            });
        }

        // Test 7: Test email summary generation
        console.log('\n🤖 Test 7: Testing email summary generation...');
        const summary = await geminiService.generateEmailSummary(sampleEmail);
        console.log('✅ Email summary generated');
        console.log(`   Summary Length: ${summary.length} characters`);
        console.log(`   Summary: ${summary.substring(0, 200)}...`);

        // Test 8: Test with non-deposition email
        console.log('\n🤖 Test 8: Testing with non-deposition email...');
        
        const nonDepositionEmail = {
            id: 'test-email-002',
            subject: 'Weekly Team Meeting',
            from: 'manager@company.com',
            date: '2024-01-15T14:00:00Z',
            body: `
Hi Team,

Just a reminder about our weekly team meeting tomorrow at 2 PM.

Agenda:
- Project updates
- Q&A session
- Next week's planning

Please let me know if you can't attend.

Best regards,
Manager
            `
        };

        const nonDepositionParsed = await geminiService.parseDepositionEmail(nonDepositionEmail);
        console.log('✅ Non-deposition email parsing completed');
        console.log(`   Is Deposition Request: ${nonDepositionParsed.is_deposition_request}`);
        console.log(`   Confidence Score: ${nonDepositionParsed.confidence_score}`);

        // Test 9: Test service status
        console.log('\n🤖 Test 9: Testing service status...');
        const status = geminiService.getStatus();
        console.log('✅ Service status retrieved:');
        console.log(`   Is Initialized: ${status.isInitialized}`);
        console.log(`   Model Name: ${status.modelName}`);
        console.log(`   Max Tokens: ${status.maxTokens}`);
        console.log(`   Temperature: ${status.temperature}`);
        console.log(`   Has API Key: ${status.hasApiKey}`);

        console.log('\n✅ All Gemini AI service tests completed successfully!');
        console.log('\n📊 Test Summary:');
        console.log('  - ✅ Gemini AI API key validation');
        console.log('  - ✅ Gemini AI service initialization');
        console.log('  - ✅ Gemini AI connection testing');
        console.log('  - ✅ Email parsing and content extraction');
        console.log('  - ✅ Participant identification and extraction');
        console.log('  - ✅ Email content validation');
        console.log('  - ✅ Email summary generation');
        console.log('  - ✅ Non-deposition email handling');
        console.log('  - ✅ Service status management');

    } catch (error) {
        console.error('❌ Gemini AI service test failed:', error.message);
        logger.error('Gemini AI service test failed', { error: error.message, stack: error.stack });
        
        if (error.message.includes('API key')) {
            console.log('\n💡 To set up Gemini AI API key:');
            console.log('1. Go to Google AI Studio: https://makersuite.google.com/app/apikey');
            console.log('2. Sign in with your Google account');
            console.log('3. Click "Create API Key"');
            console.log('4. Copy the API key');
            console.log('5. Set it in your .env file:');
            console.log('   GEMINI_API_KEY=your_api_key_here');
        }
        
        process.exit(1);
    } finally {
        // Cleanup
        await geminiService.cleanup();
    }
}

// Run the test
testGeminiService().catch(console.error);
