#!/usr/bin/env node

/**
 * Test script for logging and monitoring system
 */

require('dotenv').config();
const { logger, emailLogger, databaseLogger, workflowLogger, logError, logPerformance } = require('../config/logging-config');
const monitoringService = require('../services/monitoring-service');

async function testLoggingSystem() {
    console.log('🧪 Testing DepoBot Logging and Monitoring System...\n');

    try {
        // Test basic logging
        console.log('📝 Testing basic logging...');
        logger.info('Test info message', { test: true, timestamp: new Date().toISOString() });
        logger.warn('Test warning message', { component: 'test' });
        logger.debug('Test debug message', { level: 'debug' });

        // Test component-specific logging
        console.log('📧 Testing email logging...');
        emailLogger.info('Email processing test', { emailId: 'test-123', action: 'test' });

        console.log('🗄️ Testing database logging...');
        databaseLogger.info('Database operation test', { operation: 'SELECT', table: 'test' });

        console.log('⚙️ Testing workflow logging...');
        workflowLogger.info('Workflow execution test', { workflowId: 'test-wf', step: 'test' });

        // Test utility functions
        console.log('🔧 Testing utility functions...');
        logPerformance('test_operation', 150, { details: 'test performance logging' });

        // Test error logging
        console.log('❌ Testing error logging...');
        try {
            throw new Error('Test error for logging');
        } catch (error) {
            logError(error, { context: 'test_error_logging' });
        }

        // Test monitoring service
        console.log('📊 Testing monitoring service...');
        await monitoringService.start();

        // Record some test metrics
        monitoringService.recordEmailProcessing(true, 250);
        monitoringService.recordEmailProcessing(false, 500);
        monitoringService.recordDatabaseOperation(true, 50);
        monitoringService.recordWorkflowExecution(true, 1000);

        // Create a test alert
        monitoringService.createAlert('test_alert', 'This is a test alert', { test: true });

        // Get current metrics
        const metrics = monitoringService.getMetrics();
        console.log('📈 Current metrics:', JSON.stringify(metrics, null, 2));

        // Get system status
        const status = monitoringService.getSystemStatus();
        console.log('🏥 System status:', JSON.stringify(status, null, 2));

        // Stop monitoring service
        await monitoringService.stop();

        console.log('\n✅ All logging and monitoring tests completed successfully!');
        console.log('\n📁 Log files created in ./logs/ directory:');
        console.log('  - depobot-all.log (all logs)');
        console.log('  - depobot-error.log (error logs only)');
        console.log('  - depobot-info.log (info logs only)');
        console.log('  - depobot-email.log (email component logs)');
        console.log('  - depobot-database.log (database component logs)');
        console.log('  - depobot-workflow.log (workflow component logs)');

        console.log('\n🔍 You can view logs using:');
        console.log('  ./scripts/log-management.sh view all');
        console.log('  ./scripts/log-management.sh view error');
        console.log('  ./scripts/log-management.sh status');

        console.log('\n📊 You can run the monitoring dashboard using:');
        console.log('  node scripts/monitoring-dashboard.js');

    } catch (error) {
        console.error('❌ Test failed:', error.message);
        process.exit(1);
    }
}

// Run the test
testLoggingSystem().catch(console.error);
