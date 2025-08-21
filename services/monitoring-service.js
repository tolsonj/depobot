/**
 * Monitoring Service for DepoBot Framework
 * Tracks system health, performance metrics, and provides alerts
 */

const { logger, monitoringLogger } = require('../config/logging-config');
const { Client } = require('pg');

class MonitoringService {
    constructor() {
        this.metrics = {
            emailProcessing: {
                total: 0,
                success: 0,
                failed: 0,
                avgProcessingTime: 0
            },
            databaseOperations: {
                total: 0,
                success: 0,
                failed: 0,
                avgResponseTime: 0
            },
            workflowExecutions: {
                total: 0,
                success: 0,
                failed: 0,
                avgExecutionTime: 0
            },
            systemHealth: {
                lastCheck: null,
                status: 'unknown',
                uptime: 0,
                memoryUsage: 0,
                cpuUsage: 0
            }
        };

        this.alerts = [];
        this.startTime = Date.now();
        this.isRunning = false;
    }

    /**
     * Start the monitoring service
     */
    async start() {
        if (this.isRunning) {
            monitoringLogger.warn('Monitoring service is already running');
            return;
        }

        this.isRunning = true;
        monitoringLogger.info('Starting monitoring service');

        // Start periodic health checks
        this.healthCheckInterval = setInterval(() => {
            this.performHealthCheck();
        }, 60000); // Check every minute

        // Start metrics collection
        this.metricsInterval = setInterval(() => {
            this.collectMetrics();
        }, 300000); // Collect metrics every 5 minutes

        monitoringLogger.info('Monitoring service started successfully');
    }

    /**
     * Stop the monitoring service
     */
    async stop() {
        if (!this.isRunning) {
            monitoringLogger.warn('Monitoring service is not running');
            return;
        }

        this.isRunning = false;

        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
        }

        if (this.metricsInterval) {
            clearInterval(this.metricsInterval);
        }

        monitoringLogger.info('Monitoring service stopped');
    }

    /**
     * Perform system health check
     */
    async performHealthCheck() {
        try {
            const healthStatus = {
                timestamp: new Date().toISOString(),
                database: await this.checkDatabaseHealth(),
                n8n: await this.checkN8nHealth(),
                emailService: await this.checkEmailServiceHealth(),
                overall: 'unknown'
            };

            // Determine overall health
            const allHealthy = Object.values(healthStatus).every(status =>
                status === 'healthy' || status === 'unknown'
            );

            healthStatus.overall = allHealthy ? 'healthy' : 'unhealthy';

            this.metrics.systemHealth = {
                lastCheck: new Date(),
                status: healthStatus.overall,
                uptime: Date.now() - this.startTime,
                memoryUsage: process.memoryUsage().heapUsed / 1024 / 1024, // MB
                cpuUsage: process.cpuUsage()
            };

            monitoringLogger.info('Health check completed', healthStatus);

            // Generate alerts for unhealthy services
            if (healthStatus.overall === 'unhealthy') {
                this.createAlert('system_health', 'System health check failed', healthStatus);
            }

        } catch (error) {
            monitoringLogger.error('Health check failed', { error: error.message });
            this.createAlert('system_health', 'Health check error', { error: error.message });
        }
    }

    /**
     * Check database health
     */
    async checkDatabaseHealth() {
        try {
            const client = new Client({
                host: process.env.DB_POSTGRESDB_HOST || 'localhost',
                port: process.env.DB_POSTGRESDB_PORT || 5432,
                database: process.env.DEPOBOT_DB_DATABASE || 'depobot',
                user: process.env.DEPOBOT_DB_USER || 'depobot',
                password: process.env.DEPOBOT_DB_PASSWORD || 'depobot_password',
            });

            await client.connect();
            const result = await client.query('SELECT 1 as health_check');
            await client.end();

            return result.rows[0]?.health_check === 1 ? 'healthy' : 'unhealthy';
        } catch (error) {
            monitoringLogger.error('Database health check failed', { error: error.message });
            return 'unhealthy';
        }
    }

    /**
     * Check n8n health
     */
    async checkN8nHealth() {
        try {
            const https = require('https');
            const http = require('http');

            const protocol = process.env.N8N_PROTOCOL || 'http';
            const host = process.env.N8N_HOST || 'localhost';
            const port = process.env.N8N_PORT || '5678';

            const url = `${protocol}://${host}:${port}/healthz`;
            const client = protocol === 'https' ? https : http;

            return new Promise((resolve) => {
                const req = client.get(url, (res) => {
                    resolve(res.statusCode === 200 ? 'healthy' : 'unhealthy');
                });

                req.on('error', () => {
                    resolve('unhealthy');
                });

                req.setTimeout(5000, () => {
                    req.destroy();
                    resolve('unhealthy');
                });
            });
        } catch (error) {
            monitoringLogger.error('n8n health check failed', { error: error.message });
            return 'unhealthy';
        }
    }

    /**
     * Check email service health
     */
    async checkEmailServiceHealth() {
        // For now, assume email service is healthy if Gmail API credentials are configured
        const hasGmailCredentials = process.env.GMAIL_API_CLIENT_ID &&
            process.env.GMAIL_API_CLIENT_SECRET &&
            process.env.GMAIL_API_REFRESH_TOKEN;

        return hasGmailCredentials ? 'healthy' : 'unknown';
    }

    /**
     * Collect system metrics
     */
    async collectMetrics() {
        try {
            const metrics = {
                timestamp: new Date().toISOString(),
                system: {
                    uptime: process.uptime(),
                    memory: process.memoryUsage(),
                    cpu: process.cpuUsage()
                },
                application: this.metrics
            };

            monitoringLogger.info('Metrics collected', metrics);

            // Store metrics in database for historical analysis
            await this.storeMetrics(metrics);

        } catch (error) {
            monitoringLogger.error('Metrics collection failed', { error: error.message });
        }
    }

    /**
     * Store metrics in database
     */
    async storeMetrics(metrics) {
        try {
            const client = new Client({
                host: process.env.DB_POSTGRESDB_HOST || 'localhost',
                port: process.env.DB_POSTGRESDB_PORT || 5432,
                database: process.env.DEPOBOT_DB_DATABASE || 'depobot',
                user: process.env.DEPOBOT_DB_USER || 'depobot',
                password: process.env.DEPOBOT_DB_PASSWORD || 'depobot_password',
            });

            await client.connect();

            const query = `
        INSERT INTO scheduling_ledger (deposition_id, event_type, event_details, actor, actor_domain)
        VALUES (NULL, 'system_metrics', $1, 'monitoring-service', 'depobot-framework')
      `;

            await client.query(query, [JSON.stringify(metrics)]);
            await client.end();

        } catch (error) {
            monitoringLogger.error('Failed to store metrics', { error: error.message });
        }
    }

    /**
     * Record email processing metric
     */
    recordEmailProcessing(success, processingTime) {
        this.metrics.emailProcessing.total++;
        if (success) {
            this.metrics.emailProcessing.success++;
        } else {
            this.metrics.emailProcessing.failed++;
        }

        // Update average processing time
        const currentAvg = this.metrics.emailProcessing.avgProcessingTime;
        const totalProcessed = this.metrics.emailProcessing.success + this.metrics.emailProcessing.failed;
        this.metrics.emailProcessing.avgProcessingTime =
            (currentAvg * (totalProcessed - 1) + processingTime) / totalProcessed;
    }

    /**
     * Record database operation metric
     */
    recordDatabaseOperation(success, responseTime) {
        this.metrics.databaseOperations.total++;
        if (success) {
            this.metrics.databaseOperations.success++;
        } else {
            this.metrics.databaseOperations.failed++;
        }

        // Update average response time
        const currentAvg = this.metrics.databaseOperations.avgResponseTime;
        const totalOperations = this.metrics.databaseOperations.success + this.metrics.databaseOperations.failed;
        this.metrics.databaseOperations.avgResponseTime =
            (currentAvg * (totalOperations - 1) + responseTime) / totalOperations;
    }

    /**
     * Record workflow execution metric
     */
    recordWorkflowExecution(success, executionTime) {
        this.metrics.workflowExecutions.total++;
        if (success) {
            this.metrics.workflowExecutions.success++;
        } else {
            this.metrics.workflowExecutions.failed++;
        }

        // Update average execution time
        const currentAvg = this.metrics.workflowExecutions.avgExecutionTime;
        const totalExecutions = this.metrics.workflowExecutions.success + this.metrics.workflowExecutions.failed;
        this.metrics.workflowExecutions.avgExecutionTime =
            (currentAvg * (totalExecutions - 1) + executionTime) / totalExecutions;
    }

    /**
     * Create an alert
     */
    createAlert(type, message, details = {}) {
        const alert = {
            id: Date.now().toString(),
            type,
            message,
            details,
            timestamp: new Date().toISOString(),
            acknowledged: false
        };

        this.alerts.push(alert);
        monitoringLogger.warn('Alert created', alert);

        // Keep only last 100 alerts
        if (this.alerts.length > 100) {
            this.alerts = this.alerts.slice(-100);
        }

        return alert;
    }

    /**
     * Acknowledge an alert
     */
    acknowledgeAlert(alertId) {
        const alert = this.alerts.find(a => a.id === alertId);
        if (alert) {
            alert.acknowledged = true;
            alert.acknowledgedAt = new Date().toISOString();
            monitoringLogger.info('Alert acknowledged', { alertId });
        }
    }

    /**
     * Get current metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            alerts: this.alerts.filter(a => !a.acknowledged),
            uptime: Date.now() - this.startTime
        };
    }

    /**
     * Get system status
     */
    getSystemStatus() {
        return {
            status: this.metrics.systemHealth.status,
            uptime: this.metrics.systemHealth.uptime,
            lastCheck: this.metrics.systemHealth.lastCheck,
            isRunning: this.isRunning
        };
    }
}

// Create singleton instance
const monitoringService = new MonitoringService();

module.exports = monitoringService;
