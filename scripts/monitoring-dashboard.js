#!/usr/bin/env node

/**
 * Monitoring Dashboard for DepoBot Framework
 * Provides real-time system status, metrics, and alerts
 */

require('dotenv').config();
const monitoringService = require('../services/monitoring-service');
const { logger } = require('../config/logging-config');

class MonitoringDashboard {
    constructor() {
        this.isRunning = false;
        this.updateInterval = null;
    }

    /**
     * Start the monitoring dashboard
     */
    async start() {
        if (this.isRunning) {
            console.log('Dashboard is already running');
            return;
        }

        console.log('🚀 Starting DepoBot Monitoring Dashboard...\n');

        // Start the monitoring service
        await monitoringService.start();

        this.isRunning = true;

        // Display initial status
        this.displayStatus();

        // Update every 30 seconds
        this.updateInterval = setInterval(() => {
            this.displayStatus();
        }, 30000);

        // Handle graceful shutdown
        process.on('SIGINT', () => {
            this.stop();
        });
    }

    /**
     * Stop the monitoring dashboard
     */
    async stop() {
        if (!this.isRunning) {
            return;
        }

        console.log('\n🛑 Stopping monitoring dashboard...');

        this.isRunning = false;

        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }

        await monitoringService.stop();
        process.exit(0);
    }

    /**
     * Display current system status
     */
    displayStatus() {
        // Clear console (works on most terminals)
        console.clear();

        const metrics = monitoringService.getMetrics();
        const status = monitoringService.getSystemStatus();

        console.log('='.repeat(80));
        console.log('🔍 DepoBot Framework - Monitoring Dashboard');
        console.log('='.repeat(80));
        console.log(`📅 ${new Date().toLocaleString()}`);
        console.log(`⏱️  Uptime: ${this.formatUptime(status.uptime)}`);
        console.log(`🔄 Last Check: ${status.lastCheck ? status.lastCheck.toLocaleString() : 'Never'}`);
        console.log('');

        // System Health
        console.log('🏥 SYSTEM HEALTH');
        console.log('-'.repeat(40));
        const healthStatus = status.status === 'healthy' ? '✅ HEALTHY' : '❌ UNHEALTHY';
        console.log(`Overall Status: ${healthStatus}`);
        console.log(`Memory Usage: ${metrics.systemHealth.memoryUsage?.toFixed(2) || 'N/A'} MB`);
        console.log('');

        // Email Processing Metrics
        console.log('📧 EMAIL PROCESSING');
        console.log('-'.repeat(40));
        const emailMetrics = metrics.emailProcessing;
        const emailSuccessRate = emailMetrics.total > 0 ?
            ((emailMetrics.success / emailMetrics.total) * 100).toFixed(1) : '0.0';
        console.log(`Total Processed: ${emailMetrics.total}`);
        console.log(`Successful: ${emailMetrics.success} (${emailSuccessRate}%)`);
        console.log(`Failed: ${emailMetrics.failed}`);
        console.log(`Avg Processing Time: ${emailMetrics.avgProcessingTime?.toFixed(2) || '0.00'} ms`);
        console.log('');

        // Database Operations
        console.log('🗄️  DATABASE OPERATIONS');
        console.log('-'.repeat(40));
        const dbMetrics = metrics.databaseOperations;
        const dbSuccessRate = dbMetrics.total > 0 ?
            ((dbMetrics.success / dbMetrics.total) * 100).toFixed(1) : '0.0';
        console.log(`Total Operations: ${dbMetrics.total}`);
        console.log(`Successful: ${dbMetrics.success} (${dbSuccessRate}%)`);
        console.log(`Failed: ${dbMetrics.failed}`);
        console.log(`Avg Response Time: ${dbMetrics.avgResponseTime?.toFixed(2) || '0.00'} ms`);
        console.log('');

        // Workflow Executions
        console.log('⚙️  WORKFLOW EXECUTIONS');
        console.log('-'.repeat(40));
        const workflowMetrics = metrics.workflowExecutions;
        const workflowSuccessRate = workflowMetrics.total > 0 ?
            ((workflowMetrics.success / workflowMetrics.total) * 100).toFixed(1) : '0.0';
        console.log(`Total Executions: ${workflowMetrics.total}`);
        console.log(`Successful: ${workflowMetrics.success} (${workflowSuccessRate}%)`);
        console.log(`Failed: ${workflowMetrics.failed}`);
        console.log(`Avg Execution Time: ${workflowMetrics.avgExecutionTime?.toFixed(2) || '0.00'} ms`);
        console.log('');

        // Active Alerts
        const activeAlerts = metrics.alerts;
        if (activeAlerts.length > 0) {
            console.log('🚨 ACTIVE ALERTS');
            console.log('-'.repeat(40));
            activeAlerts.forEach((alert, index) => {
                console.log(`${index + 1}. [${alert.type.toUpperCase()}] ${alert.message}`);
                console.log(`   Time: ${new Date(alert.timestamp).toLocaleString()}`);
                if (alert.details) {
                    console.log(`   Details: ${JSON.stringify(alert.details)}`);
                }
                console.log('');
            });
        } else {
            console.log('✅ NO ACTIVE ALERTS');
            console.log('');
        }

        // Service Status
        console.log('🔗 SERVICE STATUS');
        console.log('-'.repeat(40));
        this.displayServiceStatus();
        console.log('');

        console.log('='.repeat(80));
        console.log('Press Ctrl+C to stop monitoring');
        console.log('='.repeat(80));
    }

    /**
     * Display service status
     */
    async displayServiceStatus() {
        try {
            // Check database
            const dbStatus = await monitoringService.checkDatabaseHealth();
            console.log(`Database: ${dbStatus === 'healthy' ? '✅' : '❌'} ${dbStatus}`);

            // Check n8n
            const n8nStatus = await monitoringService.checkN8nHealth();
            console.log(`n8n: ${n8nStatus === 'healthy' ? '✅' : '❌'} ${n8nStatus}`);

            // Check email service
            const emailStatus = await monitoringService.checkEmailServiceHealth();
            console.log(`Email Service: ${emailStatus === 'healthy' ? '✅' : '❌'} ${emailStatus}`);

        } catch (error) {
            console.log(`Service Status: ❌ Error checking services - ${error.message}`);
        }
    }

    /**
     * Format uptime in human readable format
     */
    formatUptime(ms) {
        if (!ms) return '0s';

        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) {
            return `${days}d ${hours % 24}h ${minutes % 60}m`;
        } else if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    }
}

// Run the dashboard if this script is executed directly
if (require.main === module) {
    const dashboard = new MonitoringDashboard();
    dashboard.start().catch(error => {
        console.error('Failed to start monitoring dashboard:', error);
        process.exit(1);
    });
}

module.exports = MonitoringDashboard;
