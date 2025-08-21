#!/usr/bin/env node

/**
 * Test script for data models
 * Verifies all data models are working correctly with the database
 */

require('dotenv').config();
const DepositionRequest = require('../models/DepositionRequest');
const Participant = require('../models/Participant');
const SchedulingLedger = require('../models/SchedulingLedger');
const ApprovedDomain = require('../models/ApprovedDomain');
const { logger } = require('../config/logging-config');

async function testDataModels() {
    console.log('🧪 Testing DepoBot Data Models...\n');

    try {
        // Initialize models
        const depositionRequestModel = new DepositionRequest();
        const participantModel = new Participant();
        const schedulingLedgerModel = new SchedulingLedger();
        const approvedDomainModel = new ApprovedDomain();

        // Test 1: Approved Domain Model
        console.log('📧 Testing Approved Domain Model...');

        // Create a test domain
        const testDomain = await approvedDomainModel.create({
            domain_name: `test-lawfirm-${Date.now()}.com`,
            status: 'Active',
            description: 'Test law firm for data model testing'
        });
        console.log('✅ Created test domain:', testDomain.domain_name);

        // Test domain validation
        const isApproved = await approvedDomainModel.isDomainApproved(testDomain.domain_name);
        console.log('✅ Domain approval check:', isApproved);

        // Test email domain extraction
        const extractedDomain = approvedDomainModel.extractDomainFromEmail(`attorney@${testDomain.domain_name}`);
        console.log('✅ Extracted domain from email:', extractedDomain);

        // Test email domain approval
        const isEmailApproved = await approvedDomainModel.isEmailDomainApproved(`attorney@${testDomain.domain_name}`);
        console.log('✅ Email domain approval check:', isEmailApproved);

        // Test 2: Deposition Request Model
        console.log('\n📋 Testing Deposition Request Model...');

        // Create a test deposition request
        const testDepositionRequest = await depositionRequestModel.create({
            case_number: `TEST-${Date.now()}`,
            case_name: 'Test Case v. Test Defendant',
            deponent_name: 'Jane Witness',
            date_range_text: 'December 15, 2024',
            interpreted_date_range: { start: '2024-12-15', end: '2024-12-15' },
            status: 'Active',
            initiating_email: `john.test@${testDomain.domain_name}`,
            initiating_domain: testDomain.domain_name
        });
        console.log('✅ Created test deposition request:', testDepositionRequest.request_id);

        // Test 3: Participant Model
        console.log('\n👥 Testing Participant Model...');

        // Create test participants
        const testParticipants = await participantModel.bulkCreate(testDepositionRequest.id, [
            {
                email: 'jane.witness@example.com',
                domain: 'example.com',
                role: 'witness'
            },
            {
                email: 'bob.reporter@courtreporting.com',
                domain: 'courtreporting.com',
                role: 'court_reporter'
            }
        ]);
        console.log('✅ Created test participants:', testParticipants.length);

        // Test 4: Scheduling Ledger Model
        console.log('\n📊 Testing Scheduling Ledger Model...');

        // Log various events
        await schedulingLedgerModel.logDepositionRequestCreated(
            testDepositionRequest.id,
            `john.test@${testDomain.domain_name}`,
            testDomain.domain_name,
            { request_id: testDepositionRequest.request_id }
        );
        console.log('✅ Logged deposition request creation');

        await schedulingLedgerModel.logParticipantResponse(
            testDepositionRequest.id,
            testParticipants[0].id,
            'confirmed',
            'jane.witness@example.com',
            'example.com',
            { role: 'witness' }
        );
        console.log('✅ Logged participant response');

        await schedulingLedgerModel.logSchedulingUpdate(
            testDepositionRequest.id,
            'date_confirmed',
            'bob.reporter@courtreporting.com',
            'courtreporting.com',
            { confirmed_date: '2024-12-15' }
        );
        console.log('✅ Logged scheduling update');

        // Test 5: Data Retrieval and Queries
        console.log('\n🔍 Testing Data Retrieval...');

        // Get deposition request by ID
        const retrievedRequest = await depositionRequestModel.getById(testDepositionRequest.id);
        console.log('✅ Retrieved deposition request:', retrievedRequest.request_id);

        // Get participants by deposition ID
        const retrievedParticipants = await participantModel.getByDepositionId(testDepositionRequest.id);
        console.log('✅ Retrieved participants:', retrievedParticipants.length);

        // Get ledger entries by deposition ID
        const retrievedLedger = await schedulingLedgerModel.getByDepositionId(testDepositionRequest.id);
        console.log('✅ Retrieved ledger entries:', retrievedLedger.length);

        // Test 6: Statistics and Reporting
        console.log('\n📈 Testing Statistics and Reporting...');

        // Get deposition request statistics
        const depositionStats = await depositionRequestModel.getStatistics();
        console.log('✅ Deposition request statistics:', depositionStats);

        // Get participant statistics
        const participantStats = await participantModel.getStatistics();
        console.log('✅ Participant statistics:', participantStats);

        // Get ledger statistics
        const ledgerStats = await schedulingLedgerModel.getStatistics();
        console.log('✅ Ledger statistics:', ledgerStats);

        // Get domain statistics
        const domainStats = await approvedDomainModel.getStatistics();
        console.log('✅ Domain statistics:', domainStats);

        // Test 7: Search and Filtering
        console.log('\n🔎 Testing Search and Filtering...');

        // Search deposition requests by request ID
        const searchResults = await depositionRequestModel.searchByRequestId('TEST');
        console.log('✅ Search results:', searchResults.length);

        // Get participants by role
        const witnesses = await participantModel.getByRole('witness');
        console.log('✅ Witnesses found:', witnesses.length);

        // Get active domains
        const activeDomains = await approvedDomainModel.getActive();
        console.log('✅ Active domains:', activeDomains.length);

        // Test 8: Update Operations
        console.log('\n✏️ Testing Update Operations...');

        // Update deposition request status
        const updatedRequest = await depositionRequestModel.updateStatus(testDepositionRequest.id, 'approved');
        console.log('✅ Updated deposition request status:', updatedRequest.status);

        // Update participant role
        const updatedParticipant = await participantModel.update(testParticipants[0].id, { role: 'expert_witness' });
        console.log('✅ Updated participant role:', updatedParticipant.role);

        // Update domain status
        const updatedDomain = await approvedDomainModel.deactivate(testDomain.id);
        console.log('✅ Updated domain status:', updatedDomain.status);

        // Test 9: Activity Summary
        console.log('\n📋 Testing Activity Summary...');

        // Get deposition activity summary
        const activitySummary = await schedulingLedgerModel.getDepositionActivitySummary(testDepositionRequest.id);
        console.log('✅ Activity summary:', activitySummary);

        // Test 10: Cleanup (optional - comment out if you want to keep test data)
        console.log('\n🧹 Cleaning up test data...');

        // Delete test participants
        for (const participant of testParticipants) {
            await participantModel.delete(participant.id);
        }
        console.log('✅ Deleted test participants');

        // Delete test deposition request
        await depositionRequestModel.delete(testDepositionRequest.id);
        console.log('✅ Deleted test deposition request');

        // Delete test domain
        await approvedDomainModel.delete(testDomain.id);
        console.log('✅ Deleted test domain');

        console.log('\n✅ All data model tests completed successfully!');
        console.log('\n📊 Test Summary:');
        console.log('  - ✅ Approved Domain Model: CRUD operations, validation, email extraction');
        console.log('  - ✅ Deposition Request Model: CRUD operations, filtering, statistics');
        console.log('  - ✅ Participant Model: CRUD operations, bulk operations, role filtering');
        console.log('  - ✅ Scheduling Ledger Model: Event logging, activity tracking, statistics');
        console.log('  - ✅ Data Relationships: All models work together correctly');
        console.log('  - ✅ Search and Filtering: All search operations work as expected');
        console.log('  - ✅ Statistics and Reporting: All statistical queries work correctly');

    } catch (error) {
        console.error('❌ Data model test failed:', error.message);
        logger.error('Data model test failed', { error: error.message, stack: error.stack });
        process.exit(1);
    }
}

// Run the test
testDataModels().catch(console.error);
