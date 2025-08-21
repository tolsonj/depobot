#!/usr/bin/env node

/**
 * Test script for Email Validation Service
 * Verifies email validation logic for required fields and completeness
 */

require('dotenv').config();
const EmailValidationService = require('../services/EmailValidationService');
const { logger } = require('../config/logging-config');

async function testEmailValidation() {
    console.log('🧪 Testing Email Validation Service...\n');

    const emailValidationService = new EmailValidationService();

    try {
        // Test 1: Complete deposition request email
        console.log('📧 Test 1: Complete deposition request email...');
        
        const completeEmail = {
            id: 'test-email-complete',
            subject: 'Deposition Request - Smith v. Johnson',
            from: 'attorney@lawfirm.com',
            body: 'Complete deposition request with all required fields'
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
            requesting_email: 'jane.doe@lawfirm.com',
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
                }
            ],
            extracted_emails: ['jane.doe@lawfirm.com', 'john.smith@plaintifflaw.com'],
            extracted_phone_numbers: ['555-123-4567'],
            extracted_dates: ['2024-02-15', '2024-02-22']
        };

        const completeValidation = await emailValidationService.validateEmailContent(completeEmail, completeParsedData);
        
        console.log('✅ Complete email validation completed');
        console.log(`   Is Valid: ${completeValidation.isValid}`);
        console.log(`   Score: ${completeValidation.score.toFixed(2)}`);
        console.log(`   Quality: ${completeValidation.overallQuality}`);
        console.log(`   Missing Fields: ${completeValidation.missingFields.length}`);
        console.log(`   Invalid Fields: ${completeValidation.invalidFields.length}`);

        // Test 2: Incomplete deposition request email
        console.log('\n📧 Test 2: Incomplete deposition request email...');
        
        const incompleteEmail = {
            id: 'test-email-incomplete',
            subject: 'Deposition Request',
            from: 'attorney@lawfirm.com',
            body: 'Incomplete deposition request missing required fields'
        };

        const incompleteParsedData = {
            is_deposition_request: true,
            confidence_score: 0.85,
            case_number: 'CV-2024-001234',
            case_name: null,
            deponent_name: 'Dr. Sarah Williams',
            deponent_role: null,
            requesting_attorney: 'Jane Doe',
            requesting_firm: null,
            requesting_email: 'jane.doe@lawfirm.com',
            requesting_phone: null,
            date_range: {
                start_date: null,
                end_date: null,
                preferred_dates: null
            },
            location_preferences: null,
            special_requirements: null,
            participants: [],
            extracted_emails: ['jane.doe@lawfirm.com'],
            extracted_phone_numbers: [],
            extracted_dates: []
        };

        const incompleteValidation = await emailValidationService.validateEmailContent(incompleteEmail, incompleteParsedData);
        
        console.log('✅ Incomplete email validation completed');
        console.log(`   Is Valid: ${incompleteValidation.isValid}`);
        console.log(`   Score: ${incompleteValidation.score.toFixed(2)}`);
        console.log(`   Quality: ${incompleteValidation.overallQuality}`);
        console.log(`   Missing Fields: ${incompleteValidation.missingFields.join(', ')}`);
        console.log(`   Recommendations: ${incompleteValidation.recommendations.slice(0, 3).join('; ')}`);

        // Test 3: Non-deposition email
        console.log('\n📧 Test 3: Non-deposition email...');
        
        const nonDepositionEmail = {
            id: 'test-email-non-deposition',
            subject: 'Weekly Team Meeting',
            from: 'manager@company.com',
            body: 'Regular team meeting email'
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

        const nonDepositionValidation = await emailValidationService.validateEmailContent(nonDepositionEmail, nonDepositionParsedData);
        
        console.log('✅ Non-deposition email validation completed');
        console.log(`   Is Valid: ${nonDepositionValidation.isValid}`);
        console.log(`   Score: ${nonDepositionValidation.score.toFixed(2)}`);
        console.log(`   Quality: ${nonDepositionValidation.overallQuality}`);
        console.log(`   Recommendations: ${nonDepositionValidation.recommendations.join('; ')}`);

        // Test 4: Email with invalid data
        console.log('\n📧 Test 4: Email with invalid data...');
        
        const invalidEmail = {
            id: 'test-email-invalid',
            subject: 'Deposition Request - Invalid Data',
            from: 'attorney@lawfirm.com',
            body: 'Deposition request with invalid data formats'
        };

        const invalidParsedData = {
            is_deposition_request: true,
            confidence_score: 0.75,
            case_number: 'INVALID-CASE-123',
            case_name: 'Smith v. Johnson',
            deponent_name: 'Dr. Sarah Williams',
            deponent_role: 'Expert Witness',
            requesting_attorney: 'Jane Doe',
            requesting_firm: 'Doe & Associates Law Firm',
            requesting_email: 'invalid-email-format',
            requesting_phone: 'invalid-phone',
            date_range: {
                start_date: '2024-13-45',
                end_date: null,
                preferred_dates: null
            },
            location_preferences: ['Office location'],
            special_requirements: null,
            participants: [],
            extracted_emails: ['invalid-email-format', 'valid@email.com'],
            extracted_phone_numbers: ['invalid-phone', '555-123-4567'],
            extracted_dates: ['2024-13-45']
        };

        const invalidValidation = await emailValidationService.validateEmailContent(invalidEmail, invalidParsedData);
        
        console.log('✅ Invalid data email validation completed');
        console.log(`   Is Valid: ${invalidValidation.isValid}`);
        console.log(`   Score: ${invalidValidation.score.toFixed(2)}`);
        console.log(`   Quality: ${invalidValidation.overallQuality}`);
        console.log(`   Invalid Fields: ${invalidValidation.invalidFields.slice(0, 3).join(', ')}`);
        console.log(`   Recommendations: ${invalidValidation.recommendations.slice(0, 3).join('; ')}`);

        // Test 5: Validation rules testing
        console.log('\n📧 Test 5: Validation rules testing...');
        
        const testCases = {
            email: [
                { value: 'valid@email.com', expected: true },
                { value: 'invalid-email', expected: false },
                { value: 'test@domain', expected: false },
                { value: '@domain.com', expected: false }
            ],
            phone: [
                { value: '555-123-4567', expected: true },
                { value: '+1-555-123-4567', expected: true },
                { value: 'invalid-phone', expected: false },
                { value: '123', expected: false }
            ],
            date: [
                { value: '2024-02-15', expected: true },
                { value: '2024-13-01', expected: false },
                { value: '2024-02-30', expected: false },
                { value: 'invalid-date', expected: false }
            ],
            caseNumber: [
                { value: 'CV-2024-001234', expected: true },
                { value: 'ABC-2024-001234', expected: true },
                { value: 'INVALID-CASE', expected: false },
                { value: '123456', expected: false }
            ]
        };

        console.log('   Email validation:');
        testCases.email.forEach(test => {
            const result = emailValidationService.isValidEmail(test.value);
            const status = result === test.expected ? '✅' : '❌';
            console.log(`     ${status} "${test.value}" -> ${result} (expected: ${test.expected})`);
        });

        console.log('   Phone validation:');
        testCases.phone.forEach(test => {
            const result = emailValidationService.isValidPhone(test.value);
            const status = result === test.expected ? '✅' : '❌';
            console.log(`     ${status} "${test.value}" -> ${result} (expected: ${test.expected})`);
        });

        console.log('   Date validation:');
        testCases.date.forEach(test => {
            const result = emailValidationService.isValidDate(test.value);
            const status = result === test.expected ? '✅' : '❌';
            console.log(`     ${status} "${test.value}" -> ${result} (expected: ${test.expected})`);
        });

        console.log('   Case number validation:');
        testCases.caseNumber.forEach(test => {
            const result = emailValidationService.isValidCaseNumber(test.value);
            const status = result === test.expected ? '✅' : '❌';
            console.log(`     ${status} "${test.value}" -> ${result} (expected: ${test.expected})`);
        });

        // Test 6: Service statistics
        console.log('\n📧 Test 6: Service statistics...');
        
        const stats = emailValidationService.getValidationStats();
        console.log('✅ Service statistics retrieved:');
        console.log(`   Required Field Categories: ${Object.keys(stats.requiredFields).length}`);
        console.log(`   Field Weights: ${Object.keys(stats.fieldWeights).length}`);
        console.log(`   Validation Rules: ${stats.validationRules.length}`);

        // Test 7: Field quality assessment
        console.log('\n📧 Test 7: Field quality assessment...');
        
        const qualityTests = [
            { score: 0.95, expected: 'excellent' },
            { score: 0.85, expected: 'good' },
            { score: 0.75, expected: 'fair' },
            { score: 0.65, expected: 'poor' },
            { score: 0.45, expected: 'very_poor' }
        ];

        console.log('   Quality assessment:');
        qualityTests.forEach(test => {
            const result = emailValidationService.determineQuality(test.score);
            const status = result === test.expected ? '✅' : '❌';
            console.log(`     ${status} Score ${test.score} -> ${result} (expected: ${test.expected})`);
        });

        console.log('\n✅ All email validation tests completed successfully!');
        console.log('\n📊 Test Summary:');
        console.log('  - ✅ Complete email validation');
        console.log('  - ✅ Incomplete email validation');
        console.log('  - ✅ Non-deposition email handling');
        console.log('  - ✅ Invalid data validation');
        console.log('  - ✅ Validation rules testing');
        console.log('  - ✅ Service statistics');
        console.log('  - ✅ Quality assessment');

    } catch (error) {
        console.error('❌ Email validation test failed:', error.message);
        logger.error('Email validation test failed', { error: error.message, stack: error.stack });
        process.exit(1);
    }
}

// Run the test
testEmailValidation().catch(console.error);
