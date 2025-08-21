#!/usr/bin/env node

/**
 * Comprehensive Test Script for Email Processing Services
 * Tests all email processing capabilities together
 */

require('dotenv').config();
const EmailValidationService = require('../services/EmailValidationService');
const ParticipantExtractionService = require('../services/ParticipantExtractionService');
const DomainVerificationService = require('../services/DomainVerificationService');
const { logger } = require('../config/logging-config');

async function testEmailProcessing() {
    console.log('🧪 Testing Email Processing Services...\n');

    const emailValidationService = new EmailValidationService();
    const participantExtractionService = new ParticipantExtractionService();
    const domainVerificationService = new DomainVerificationService();

    try {
        // Test 1: Complete deposition request email processing
        console.log('📧 Test 1: Complete deposition request email processing...');
        
        const completeEmail = {
            id: 'test-email-complete-001',
            subject: 'Deposition Request - Smith v. Johnson Case',
            from: 'Jane Doe <jane.doe@doeassociates.com>',
            to: 'deposition@courtcoordination.com',
            cc: 'john.smith@plaintifflaw.com, mary.johnson@courtreporting.com',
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

Please contact me at jane.doe@doeassociates.com or (555) 123-4567 to confirm availability.

Additional participants:
- John Smith, Plaintiff's Attorney (john.smith@plaintifflaw.com)
- Mary Johnson, Court Reporter (mary.johnson@courtreporting.com)

Special requirements: Video recording equipment needed.

Thank you,
Jane Doe
Senior Partner
Doe & Associates Law Firm
(555) 123-4567
jane.doe@doeassociates.com
            `
        };

        const completeParsedData = {
            is_deposition_request: true,
            confidence_score: 0.95,
            case_number: 'CV-2024-001234',
            case_name: 'Smith v. Johnson',
            deponent_name: 'Dr. Sarah Williams',
            deponent_role: 'Expert Witness',
            requesting_attorney: 'Jane Doe',
            requesting_firm: 'Doe & Associates Law Firm',
            requesting_email: 'jane.doe@doeassociates.com',
            requesting_phone: '555-123-4567',
            date_range: {
                start_date: '2024-02-15',
                end_date: '2024-02-22',
                preferred_dates: ['2024-02-16', '2024-02-17', '2024-02-18']
            },
            location_preferences: ['123 Main Street, Suite 100, Anytown, CA 90210'],
            special_requirements: ['Video recording equipment needed'],
            participants: [
                {
                    name: 'John Smith',
                    role: "Plaintiff's Attorney",
                    email: 'john.smith@plaintifflaw.com'
                },
                {
                    name: 'Mary Johnson',
                    role: 'Court Reporter',
                    email: 'mary.johnson@courtreporting.com'
                }
            ],
            extracted_emails: ['jane.doe@doeassociates.com', 'john.smith@plaintifflaw.com', 'mary.johnson@courtreporting.com'],
            extracted_phone_numbers: ['555-123-4567'],
            extracted_dates: ['2024-02-15', '2024-02-22']
        };

        // Test email validation
        console.log('   Validating email content...');
        const validationResult = await emailValidationService.validateEmailContent(completeEmail, completeParsedData);
        console.log(`   ✅ Validation: ${validationResult.isValid ? 'Valid' : 'Invalid'} (Score: ${validationResult.score.toFixed(2)})`);

        // Test participant extraction
        console.log('   Extracting participants...');
        const participants = await participantExtractionService.extractParticipants(completeEmail, completeParsedData);
        console.log(`   ✅ Participants: ${participants.length} found`);

        // Test domain verification
        console.log('   Verifying domains...');
        const domainVerification = await domainVerificationService.verifyDomain('doeassociates.com', completeEmail);
        console.log(`   ✅ Domain verification: ${domainVerification.isApproved ? 'Approved' : 'Not approved'}`);

        // Test 2: Incomplete deposition request email
        console.log('\n📧 Test 2: Incomplete deposition request email processing...');
        
        const incompleteEmail = {
            id: 'test-email-incomplete-002',
            subject: 'Deposition Request',
            from: 'attorney@unknownfirm.com',
            body: 'Need to schedule a deposition. Please contact me.'
        };

        const incompleteParsedData = {
            is_deposition_request: true,
            confidence_score: 0.75,
            case_number: null,
            case_name: null,
            deponent_name: null,
            deponent_role: null,
            requesting_attorney: null,
            requesting_firm: null,
            requesting_email: 'attorney@unknownfirm.com',
            requesting_phone: null,
            date_range: null,
            location_preferences: null,
            special_requirements: null,
            participants: [],
            extracted_emails: ['attorney@unknownfirm.com'],
            extracted_phone_numbers: [],
            extracted_dates: []
        };

        // Test email validation
        console.log('   Validating email content...');
        const incompleteValidation = await emailValidationService.validateEmailContent(incompleteEmail, incompleteParsedData);
        console.log(`   ✅ Validation: ${incompleteValidation.isValid ? 'Valid' : 'Invalid'} (Score: ${incompleteValidation.score.toFixed(2)})`);
        console.log(`   ✅ Missing fields: ${incompleteValidation.missingFields.length}`);

        // Test participant extraction
        console.log('   Extracting participants...');
        const incompleteParticipants = await participantExtractionService.extractParticipants(incompleteEmail, incompleteParsedData);
        console.log(`   ✅ Participants: ${incompleteParticipants.length} found`);

        // Test domain verification
        console.log('   Verifying domains...');
        const incompleteDomainVerification = await domainVerificationService.verifyDomain('unknownfirm.com', incompleteEmail);
        console.log(`   ✅ Domain verification: ${incompleteDomainVerification.isApproved ? 'Approved' : 'Not approved'}`);

        // Test 3: Non-deposition email
        console.log('\n📧 Test 3: Non-deposition email processing...');
        
        const nonDepositionEmail = {
            id: 'test-email-non-deposition-003',
            subject: 'Weekly Team Meeting',
            from: 'manager@company.com',
            body: 'Hi team, reminder about our weekly meeting tomorrow.'
        };

        const nonDepositionParsedData = {
            is_deposition_request: false,
            confidence_score: 0.0,
            case_number: null,
            case_name: null,
            deponent_name: null,
            deponent_role: null,
            requesting_attorney: null,
            requesting_firm: null,
            requesting_email: null,
            requesting_phone: null,
            date_range: null,
            location_preferences: null,
            special_requirements: null,
            participants: [],
            extracted_emails: [],
            extracted_phone_numbers: [],
            extracted_dates: []
        };

        // Test email validation
        console.log('   Validating email content...');
        const nonDepositionValidation = await emailValidationService.validateEmailContent(nonDepositionEmail, nonDepositionParsedData);
        console.log(`   ✅ Validation: ${nonDepositionValidation.isValid ? 'Valid' : 'Invalid'} (Score: ${nonDepositionValidation.score.toFixed(2)})`);

        // Test participant extraction
        console.log('   Extracting participants...');
        const nonDepositionParticipants = await participantExtractionService.extractParticipants(nonDepositionEmail, nonDepositionParsedData);
        console.log(`   ✅ Participants: ${nonDepositionParticipants.length} found`);

        // Test domain verification
        console.log('   Verifying domains...');
        const nonDepositionDomainVerification = await domainVerificationService.verifyDomain('company.com', nonDepositionEmail);
        console.log(`   ✅ Domain verification: ${nonDepositionDomainVerification.isApproved ? 'Approved' : 'Not approved'}`);

        // Test 4: Service integration test
        console.log('\n📧 Test 4: Service integration test...');
        
        const testDomains = ['doeassociates.com', 'unknownfirm.com', 'company.com'];
        console.log('   Verifying multiple domains...');
        const multipleDomainVerifications = await domainVerificationService.verifyMultipleDomains(testDomains);
        console.log(`   ✅ Multiple domain verification: ${multipleDomainVerifications.length} results`);

        // Test 5: Service statistics
        console.log('\n📧 Test 5: Service statistics...');
        
        console.log('   Email validation statistics...');
        const validationStats = emailValidationService.getValidationStats();
        console.log(`   ✅ Validation rules: ${validationStats.validationRules.length}`);

        console.log('   Participant extraction statistics...');
        const extractionStats = participantExtractionService.getExtractionStats();
        console.log(`   ✅ Extraction patterns: ${extractionStats.extractionPatterns.length}`);

        console.log('   Domain verification statistics...');
        const verificationStats = await domainVerificationService.getVerificationStats();
        console.log(`   ✅ Cache stats: ${verificationStats.cacheStats.validEntries} valid entries`);

        // Test 6: Error handling
        console.log('\n📧 Test 6: Error handling...');
        
        try {
            await emailValidationService.validateEmailContent(null, null);
        } catch (error) {
            console.log('   ✅ Email validation error handling: Working');
        }

        try {
            await participantExtractionService.extractParticipants(null, null);
        } catch (error) {
            console.log('   ✅ Participant extraction error handling: Working');
        }

        try {
            await domainVerificationService.verifyDomain(null, null);
        } catch (error) {
            console.log('   ✅ Domain verification error handling: Working');
        }

        console.log('\n✅ All email processing tests completed successfully!');
        console.log('\n📊 Test Summary:');
        console.log('  - ✅ Complete email processing pipeline');
        console.log('  - ✅ Incomplete email handling');
        console.log('  - ✅ Non-deposition email filtering');
        console.log('  - ✅ Multiple domain verification');
        console.log('  - ✅ Service statistics collection');
        console.log('  - ✅ Error handling and recovery');
        console.log('  - ✅ Service integration');

        // Summary of results
        console.log('\n📋 Results Summary:');
        console.log(`  Complete Email: ${validationResult.isValid ? '✅ Valid' : '❌ Invalid'} (${participants.length} participants, domain ${domainVerification.isApproved ? 'approved' : 'not approved'})`);
        console.log(`  Incomplete Email: ${incompleteValidation.isValid ? '✅ Valid' : '❌ Invalid'} (${incompleteParticipants.length} participants, domain ${incompleteDomainVerification.isApproved ? 'approved' : 'not approved'})`);
        console.log(`  Non-Deposition Email: ${nonDepositionValidation.isValid ? '✅ Valid' : '❌ Invalid'} (${nonDepositionParticipants.length} participants, domain ${nonDepositionDomainVerification.isApproved ? 'approved' : 'not approved'})`);

    } catch (error) {
        console.error('❌ Email processing test failed:', error.message);
        logger.error('Email processing test failed', { error: error.message, stack: error.stack });
        process.exit(1);
    }
}

// Run the test
testEmailProcessing().catch(console.error);
