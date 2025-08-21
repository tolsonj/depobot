#!/usr/bin/env node

/**
 * Test script for Gmail Service
 * Verifies Gmail API integration and email polling functionality
 */

require('dotenv').config();
const GmailService = require('../services/GmailService');
const { logger } = require('../config/logging-config');

async function testGmailService() {
    console.log('🧪 Testing Gmail Service...\n');

    const gmailService = new GmailService();

    try {
        // Test 1: Check if credentials are configured
        console.log('📧 Test 1: Checking Gmail API credentials...');

        const hasCredentials = gmailService.credentials.client_id &&
            gmailService.credentials.client_secret &&
            gmailService.credentials.refresh_token;

        if (!hasCredentials) {
            console.log('⚠️  Gmail API credentials not configured. Skipping authentication tests.');
            console.log('   To test Gmail integration, set the following environment variables:');
            console.log('   - GMAIL_API_CLIENT_ID');
            console.log('   - GMAIL_API_CLIENT_SECRET');
            console.log('   - GMAIL_API_REFRESH_TOKEN');
            console.log('\n   You can get these credentials from Google Cloud Console:');
            console.log('   https://console.cloud.google.com/apis/credentials');
            return;
        }

        console.log('✅ Gmail API credentials found');

        // Test 2: Initialize Gmail service
        console.log('\n📧 Test 2: Initializing Gmail service...');
        await gmailService.initialize();
        console.log('✅ Gmail service initialized successfully');

        // Test 3: Test authentication
        console.log('\n📧 Test 3: Testing Gmail authentication...');
        const profile = await gmailService.testAuthentication();
        console.log('✅ Gmail authentication successful');
        console.log(`   Email: ${profile.emailAddress}`);
        console.log(`   Total Messages: ${profile.messagesTotal}`);
        console.log(`   Total Threads: ${profile.threadsTotal}`);

        // Test 4: Get recent emails (last 24 hours)
        console.log('\n📧 Test 4: Fetching recent emails...');
        const fromTime = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
        const emails = await gmailService.getEmails(fromTime, 5); // Get up to 5 emails

        console.log(`✅ Retrieved ${emails.length} emails from the last 24 hours`);

        if (emails.length > 0) {
            console.log('\n📋 Sample email details:');
            const sampleEmail = emails[0];
            console.log(`   Subject: ${sampleEmail.subject || 'No subject'}`);
            console.log(`   From: ${sampleEmail.from || 'Unknown sender'}`);
            console.log(`   Date: ${sampleEmail.date || 'Unknown date'}`);
            console.log(`   Snippet: ${sampleEmail.snippet ? sampleEmail.snippet.substring(0, 100) + '...' : 'No snippet'}`);
            console.log(`   Attachments: ${sampleEmail.attachments.length}`);
        }

        // Test 5: Test email polling status
        console.log('\n📧 Test 5: Testing polling status...');
        const pollingStatus = gmailService.getPollingStatus();
        console.log('✅ Polling status retrieved:');
        console.log(`   Is Polling: ${pollingStatus.isPolling}`);
        console.log(`   Is Authenticated: ${pollingStatus.isAuthenticated}`);
        console.log(`   Last Poll Time: ${pollingStatus.lastPollTime || 'Never'}`);
        console.log(`   Poll Interval: ${pollingStatus.pollInterval}`);

        // Test 6: Test label operations (if emails exist)
        if (emails.length > 0) {
            console.log('\n📧 Test 6: Testing label operations...');
            const testLabelName = 'DepoBot-Test';

            try {
                await gmailService.addLabel(emails[0].id, testLabelName);
                console.log(`✅ Successfully added label '${testLabelName}' to email`);
            } catch (error) {
                console.log(`⚠️  Could not add label (this is normal if no write permissions): ${error.message}`);
            }
        }

        // Test 7: Test email marking operations (if emails exist)
        if (emails.length > 0) {
            console.log('\n📧 Test 7: Testing email marking operations...');

            try {
                await gmailService.markAsRead(emails[0].id);
                console.log('✅ Successfully marked email as read');

                await gmailService.markAsUnread(emails[0].id);
                console.log('✅ Successfully marked email as unread');
            } catch (error) {
                console.log(`⚠️  Could not modify email status (this is normal if no write permissions): ${error.message}`);
            }
        }

        console.log('\n✅ All Gmail service tests completed successfully!');
        console.log('\n📊 Test Summary:');
        console.log('  - ✅ Gmail API credentials validation');
        console.log('  - ✅ Gmail service initialization');
        console.log('  - ✅ Gmail authentication');
        console.log('  - ✅ Email retrieval and parsing');
        console.log('  - ✅ Polling status management');
        console.log('  - ✅ Label operations (if permissions allow)');
        console.log('  - ✅ Email status modification (if permissions allow)');

    } catch (error) {
        console.error('❌ Gmail service test failed:', error.message);
        logger.error('Gmail service test failed', { error: error.message, stack: error.stack });

        if (error.message.includes('credentials')) {
            console.log('\n💡 To set up Gmail API credentials:');
            console.log('1. Go to Google Cloud Console: https://console.cloud.google.com/');
            console.log('2. Create a new project or select existing one');
            console.log('3. Enable Gmail API');
            console.log('4. Create OAuth 2.0 credentials');
            console.log('5. Set the credentials in your .env file:');
            console.log('   GMAIL_API_CLIENT_ID=your_client_id');
            console.log('   GMAIL_API_CLIENT_SECRET=your_client_secret');
            console.log('   GMAIL_API_REFRESH_TOKEN=your_refresh_token');
        }

        process.exit(1);
    } finally {
        // Cleanup
        await gmailService.cleanup();
    }
}

// Run the test
testGmailService().catch(console.error);
