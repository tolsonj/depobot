#!/usr/bin/env node

/**
 * Test script for Business Logic Services
 * Tests all services created in task 5.0
 */

const ConsensusTrackingService = require('../services/ConsensusTrackingService');
const ReminderSchedulingService = require('../services/ReminderSchedulingService');
const PermissionsValidationService = require('../services/PermissionsValidationService');
const SummaryEmailGenerationService = require('../services/SummaryEmailGenerationService');
const ConflictDetectionService = require('../services/ConflictDetectionService');

const { logger } = require('../config/logging-config');

class BusinessLogicServicesTest {
    constructor() {
        this.consensusService = new ConsensusTrackingService();
        this.reminderService = new ReminderSchedulingService();
        this.permissionsService = new PermissionsValidationService();
        this.emailService = new SummaryEmailGenerationService();
        this.conflictService = new ConflictDetectionService();

        this.testResults = {
            consensus_tracking: { passed: 0, failed: 0, tests: [] },
            reminder_scheduling: { passed: 0, failed: 0, tests: [] },
            permissions_validation: { passed: 0, failed: 0, tests: [] },
            email_generation: { passed: 0, failed: 0, tests: [] },
            conflict_detection: { passed: 0, failed: 0, tests: [] }
        };
    }

    async runAllTests() {
        console.log('🚀 Starting Business Logic Services Tests...\n');

        try {
            await this.testConsensusTrackingService();
            await this.testReminderSchedulingService();
            await this.testPermissionsValidationService();
            await this.testEmailGenerationService();
            await this.testConflictDetectionService();

            this.printSummary();

        } catch (error) {
            console.error('❌ Test suite failed:', error.message);
            process.exit(1);
        }
    }

    async testConsensusTrackingService() {
        console.log('📊 Testing Consensus Tracking Service...');

        // Test 1: Service initialization
        await this.runTest('consensus_tracking', 'Service Initialization', async () => {
            if (!this.consensusService) {
                throw new Error('ConsensusTrackingService not initialized');
            }

            // Check if service has required methods
            const requiredMethods = [
                'checkConsensusStatus',
                'recordParticipantResponse',
                'markConsensusReached',
                'getPendingConsensusItems',
                'generateConsensusSummaryReport'
            ];

            for (const method of requiredMethods) {
                if (typeof this.consensusService[method] !== 'function') {
                    throw new Error(`Missing method: ${method}`);
                }
            }

            return 'Service initialized with all required methods';
        });

        // Test 2: Consensus thresholds
        await this.runTest('consensus_tracking', 'Consensus Thresholds', async () => {
            const thresholds = this.consensusService.consensusThresholds;

            if (!thresholds.UNANIMOUS || !thresholds.MAJORITY || !thresholds.SIMPLE_MAJORITY) {
                throw new Error('Missing consensus thresholds');
            }

            if (thresholds.UNANIMOUS !== 1.0) {
                throw new Error('Incorrect UNANIMOUS threshold');
            }

            return `Thresholds configured: ${Object.keys(thresholds).join(', ')}`;
        });

        // Test 3: Response types
        await this.runTest('consensus_tracking', 'Response Types', async () => {
            const responseTypes = this.consensusService.responseTypes;
            const expectedTypes = ['ACCEPT', 'REJECT', 'COUNTER_PROPOSE', 'PENDING', 'NO_RESPONSE'];

            for (const type of expectedTypes) {
                if (!responseTypes[type]) {
                    throw new Error(`Missing response type: ${type}`);
                }
            }

            return `Response types configured: ${Object.keys(responseTypes).join(', ')}`;
        });

        console.log('✅ Consensus Tracking Service tests completed\n');
    }

    async testReminderSchedulingService() {
        console.log('⏰ Testing Reminder Scheduling Service...');

        // Test 1: Service initialization
        await this.runTest('reminder_scheduling', 'Service Initialization', async () => {
            if (!this.reminderService) {
                throw new Error('ReminderSchedulingService not initialized');
            }

            const requiredMethods = [
                'scheduleReminder',
                'scheduleInitialReminders',
                'getPendingReminders',
                'markReminderSent',
                'cancelParticipantReminders'
            ];

            for (const method of requiredMethods) {
                if (typeof this.reminderService[method] !== 'function') {
                    throw new Error(`Missing method: ${method}`);
                }
            }

            return 'Service initialized with all required methods';
        });

        // Test 2: Reminder intervals
        await this.runTest('reminder_scheduling', 'Reminder Intervals', async () => {
            const intervals = this.reminderService.reminderIntervals;
            const expectedIntervals = ['INITIAL', 'FIRST_FOLLOWUP', 'SECOND_FOLLOWUP', 'FINAL_FOLLOWUP', 'URGENT'];

            for (const interval of expectedIntervals) {
                if (!intervals[interval]) {
                    throw new Error(`Missing reminder interval: ${interval}`);
                }
            }

            return `Intervals configured: ${Object.keys(intervals).join(', ')}`;
        });

        // Test 3: Reminder types
        await this.runTest('reminder_scheduling', 'Reminder Types', async () => {
            const types = this.reminderService.reminderTypes;
            const expectedTypes = ['INITIAL_RESPONSE', 'FOLLOW_UP', 'URGENT', 'CONSENSUS_PENDING', 'FINAL_NOTICE'];

            for (const type of expectedTypes) {
                if (!types[type]) {
                    throw new Error(`Missing reminder type: ${type}`);
                }
            }

            return `Types configured: ${Object.keys(types).join(', ')}`;
        });

        console.log('✅ Reminder Scheduling Service tests completed\n');
    }

    async testPermissionsValidationService() {
        console.log('🔐 Testing Permissions Validation Service...');

        // Test 1: Service initialization
        await this.runTest('permissions_validation', 'Service Initialization', async () => {
            if (!this.permissionsService) {
                throw new Error('PermissionsValidationService not initialized');
            }

            const requiredMethods = [
                'validateDomain',
                'validateUserPermissions',
                'canInitiateDeposition',
                'canParticipateInDeposition',
                'getUserPermissionsSummary'
            ];

            for (const method of requiredMethods) {
                if (typeof this.permissionsService[method] !== 'function') {
                    throw new Error(`Missing method: ${method}`);
                }
            }

            return 'Service initialized with all required methods';
        });

        // Test 2: Permission levels
        await this.runTest('permissions_validation', 'Permission Levels', async () => {
            const levels = this.permissionsService.permissionLevels;
            const expectedLevels = ['NONE', 'READ', 'PARTICIPATE', 'INITIATE', 'ADMIN'];

            for (const level of expectedLevels) {
                if (levels[level] === undefined) {
                    throw new Error(`Missing permission level: ${level}`);
                }
            }

            return `Permission levels configured: ${Object.keys(levels).join(', ')}`;
        });

        // Test 3: Role permissions
        await this.runTest('permissions_validation', 'Role Permissions', async () => {
            const rolePermissions = this.permissionsService.rolePermissions;
            const expectedRoles = ['attorney', 'paralegal', 'court_reporter', 'witness', 'admin'];

            for (const role of expectedRoles) {
                if (rolePermissions[role] === undefined) {
                    throw new Error(`Missing role permission: ${role}`);
                }
            }

            return `Role permissions configured: ${Object.keys(rolePermissions).join(', ')}`;
        });

        // Test 4: Email domain extraction
        await this.runTest('permissions_validation', 'Email Domain Extraction', async () => {
            const testCases = [
                { email: 'test@example.com', expected: 'example.com' },
                { email: 'user@lawfirm.org', expected: 'lawfirm.org' },
                { email: 'invalid-email', expected: null },
                { email: '', expected: null }
            ];

            for (const testCase of testCases) {
                const result = this.permissionsService.extractDomain(testCase.email);
                if (result !== testCase.expected) {
                    throw new Error(`Domain extraction failed for ${testCase.email}: expected ${testCase.expected}, got ${result}`);
                }
            }

            return 'Email domain extraction working correctly';
        });

        console.log('✅ Permissions Validation Service tests completed\n');
    }

    async testEmailGenerationService() {
        console.log('📧 Testing Email Generation Service...');

        // Test 1: Service initialization
        await this.runTest('email_generation', 'Service Initialization', async () => {
            if (!this.emailService) {
                throw new Error('SummaryEmailGenerationService not initialized');
            }

            const requiredMethods = [
                'generateInitialRequestEmail',
                'generateStatusUpdateEmail',
                'generateConsensusReachedEmail',
                'generateReminderEmail',
                'generateDepositionSummaryReport'
            ];

            for (const method of requiredMethods) {
                if (typeof this.emailService[method] !== 'function') {
                    throw new Error(`Missing method: ${method}`);
                }
            }

            return 'Service initialized with all required methods';
        });

        // Test 2: Email templates
        await this.runTest('email_generation', 'Email Templates', async () => {
            const templates = this.emailService.templates;
            const expectedTemplates = [
                'INITIAL_REQUEST', 'STATUS_UPDATE', 'CONSENSUS_REACHED',
                'REMINDER', 'FINAL_CONFIRMATION', 'CANCELLATION'
            ];

            for (const template of expectedTemplates) {
                if (!templates[template]) {
                    throw new Error(`Missing email template: ${template}`);
                }
            }

            return `Email templates configured: ${Object.keys(templates).join(', ')}`;
        });

        // Test 3: Email priorities
        await this.runTest('email_generation', 'Email Priorities', async () => {
            const priorities = this.emailService.priorities;
            const expectedPriorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

            for (const priority of expectedPriorities) {
                if (!priorities[priority]) {
                    throw new Error(`Missing email priority: ${priority}`);
                }
            }

            return `Email priorities configured: ${Object.keys(priorities).join(', ')}`;
        });

        // Test 4: Helper methods
        await this.runTest('email_generation', 'Helper Methods', async () => {
            const helperMethods = [
                'calculateResponseDeadline',
                'calculateDaysSince',
                'calculateUrgencyLevel',
                'generatePersonalizedMessage'
            ];

            for (const method of helperMethods) {
                if (typeof this.emailService[method] !== 'function') {
                    throw new Error(`Missing helper method: ${method}`);
                }
            }

            // Test calculateDaysSince
            const testDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago
            const daysSince = this.emailService.calculateDaysSince(testDate);
            if (daysSince !== 1) {
                throw new Error(`calculateDaysSince failed: expected 1, got ${daysSince}`);
            }

            return 'Helper methods working correctly';
        });

        console.log('✅ Email Generation Service tests completed\n');
    }

    async testConflictDetectionService() {
        console.log('⚠️ Testing Conflict Detection Service...');

        // Test 1: Service initialization
        await this.runTest('conflict_detection', 'Service Initialization', async () => {
            if (!this.conflictService) {
                throw new Error('ConflictDetectionService not initialized');
            }

            const requiredMethods = [
                'detectConflicts',
                'resolveConflicts',
                'detectParticipantOverlapConflicts',
                'detectDateConflicts',
                'detectResourceConflicts'
            ];

            for (const method of requiredMethods) {
                if (typeof this.conflictService[method] !== 'function') {
                    throw new Error(`Missing method: ${method}`);
                }
            }

            return 'Service initialized with all required methods';
        });

        // Test 2: Conflict types
        await this.runTest('conflict_detection', 'Conflict Types', async () => {
            const conflictTypes = this.conflictService.conflictTypes;
            const expectedTypes = [
                'PARTICIPANT_OVERLAP', 'DATE_CONFLICT', 'RESOURCE_CONFLICT',
                'DOMAIN_CONFLICT', 'CAPACITY_CONFLICT', 'PRIORITY_CONFLICT'
            ];

            for (const type of expectedTypes) {
                if (!conflictTypes[type]) {
                    throw new Error(`Missing conflict type: ${type}`);
                }
            }

            return `Conflict types configured: ${Object.keys(conflictTypes).join(', ')}`;
        });

        // Test 3: Severity levels
        await this.runTest('conflict_detection', 'Severity Levels', async () => {
            const severityLevels = this.conflictService.severityLevels;
            const expectedLevels = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

            for (const level of expectedLevels) {
                if (!severityLevels[level]) {
                    throw new Error(`Missing severity level: ${level}`);
                }
            }

            return `Severity levels configured: ${Object.keys(severityLevels).join(', ')}`;
        });

        // Test 4: Resolution strategies
        await this.runTest('conflict_detection', 'Resolution Strategies', async () => {
            const strategies = this.conflictService.resolutionStrategies;
            const expectedStrategies = ['AUTOMATIC', 'MANUAL_REVIEW', 'PARTICIPANT_CHOICE', 'ESCALATION'];

            for (const strategy of expectedStrategies) {
                if (!strategies[strategy]) {
                    throw new Error(`Missing resolution strategy: ${strategy}`);
                }
            }

            return `Resolution strategies configured: ${Object.keys(strategies).join(', ')}`;
        });

        console.log('✅ Conflict Detection Service tests completed\n');
    }

    async runTest(category, testName, testFunction) {
        try {
            const result = await testFunction();
            this.testResults[category].passed++;
            this.testResults[category].tests.push({
                name: testName,
                status: 'PASSED',
                result: result
            });
            console.log(`  ✅ ${testName}: ${result}`);
        } catch (error) {
            this.testResults[category].failed++;
            this.testResults[category].tests.push({
                name: testName,
                status: 'FAILED',
                error: error.message
            });
            console.log(`  ❌ ${testName}: ${error.message}`);
        }
    }

    printSummary() {
        console.log('\n📋 Test Summary');
        console.log('================');

        let totalPassed = 0;
        let totalFailed = 0;

        for (const [category, results] of Object.entries(this.testResults)) {
            const categoryName = category.replace(/_/g, ' ').toUpperCase();
            console.log(`\n${categoryName}:`);
            console.log(`  Passed: ${results.passed}`);
            console.log(`  Failed: ${results.failed}`);

            totalPassed += results.passed;
            totalFailed += results.failed;

            if (results.failed > 0) {
                console.log('  Failed tests:');
                results.tests.filter(t => t.status === 'FAILED').forEach(test => {
                    console.log(`    - ${test.name}: ${test.error}`);
                });
            }
        }

        console.log('\n🎯 OVERALL RESULTS:');
        console.log(`Total Tests: ${totalPassed + totalFailed}`);
        console.log(`Passed: ${totalPassed}`);
        console.log(`Failed: ${totalFailed}`);
        console.log(`Success Rate: ${((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(1)}%`);

        if (totalFailed === 0) {
            console.log('\n🎉 All tests passed! Business Logic Services are ready for use.');
        } else {
            console.log('\n⚠️ Some tests failed. Please review the issues above.');
        }
    }
}

// Run tests if this script is executed directly
if (require.main === module) {
    const tester = new BusinessLogicServicesTest();
    tester.runAllTests().catch(error => {
        console.error('Test execution failed:', error);
        process.exit(1);
    });
}

module.exports = BusinessLogicServicesTest;
