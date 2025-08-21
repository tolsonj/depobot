/**
 * Logging Configuration for DepoBot Framework
 * Provides structured logging with different levels and output formats
 */

const winston = require('winston');
const path = require('path');

// Define log levels
const logLevels = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3,
    trace: 4
};

// Define log colors
const logColors = {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    debug: 'blue',
    trace: 'magenta'
};

// Create log directory if it doesn't exist
const fs = require('fs');
const logDir = path.join(__dirname, '..', 'logs');
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
}

// Custom format for structured logging
const structuredFormat = winston.format.combine(
    winston.format.timestamp({
        format: 'YYYY-MM-DD HH:mm:ss'
    }),
    winston.format.errors({ stack: true }),
    winston.format.json()
);

// Console format for development
const consoleFormat = winston.format.combine(
    winston.format.colorize({ all: true }),
    winston.format.timestamp({
        format: 'HH:mm:ss'
    }),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
        let log = `${timestamp} [${level}]: ${message}`;
        if (Object.keys(meta).length > 0) {
            log += ` ${JSON.stringify(meta)}`;
        }
        return log;
    })
);

// Create the main logger
const logger = winston.createLogger({
    levels: logLevels,
    level: process.env.LOG_LEVEL || 'info',
    format: structuredFormat,
    defaultMeta: {
        service: 'depobot-framework',
        version: process.env.npm_package_version || '1.0.0'
    },
    transports: [
        // Console transport for development
        new winston.transports.Console({
            format: consoleFormat,
            level: process.env.LOG_LEVEL || 'info'
        }),

        // File transport for all logs
        new winston.transports.File({
            filename: path.join(logDir, 'depobot-all.log'),
            format: structuredFormat,
            maxsize: 10 * 1024 * 1024, // 10MB
            maxFiles: 5,
            tailable: true
        }),

        // Error file transport
        new winston.transports.File({
            filename: path.join(logDir, 'depobot-error.log'),
            level: 'error',
            format: structuredFormat,
            maxsize: 10 * 1024 * 1024, // 10MB
            maxFiles: 5,
            tailable: true
        }),

        // Info file transport for important events
        new winston.transports.File({
            filename: path.join(logDir, 'depobot-info.log'),
            level: 'info',
            format: structuredFormat,
            maxsize: 10 * 1024 * 1024, // 10MB
            maxFiles: 3,
            tailable: true
        })
    ]
});

// Add colors to winston
winston.addColors(logColors);

// Create specialized loggers for different components
const createComponentLogger = (component) => {
    return winston.createLogger({
        levels: logLevels,
        level: process.env.LOG_LEVEL || 'info',
        format: structuredFormat,
        defaultMeta: {
            service: 'depobot-framework',
            component: component,
            version: process.env.npm_package_version || '1.0.0'
        },
        transports: [
            new winston.transports.Console({
                format: consoleFormat,
                level: process.env.LOG_LEVEL || 'info'
            }),
            new winston.transports.File({
                filename: path.join(logDir, `depobot-${component}.log`),
                format: structuredFormat,
                maxsize: 10 * 1024 * 1024, // 10MB
                maxFiles: 3,
                tailable: true
            })
        ]
    });
};

// Export loggers for different components
module.exports = {
    // Main logger
    logger,

    // Component-specific loggers
    emailLogger: createComponentLogger('email'),
    databaseLogger: createComponentLogger('database'),
    workflowLogger: createComponentLogger('workflow'),
    apiLogger: createComponentLogger('api'),
    monitoringLogger: createComponentLogger('monitoring'),

    // Utility functions
    logError: (error, context = {}) => {
        logger.error('Application error', {
            error: error.message,
            stack: error.stack,
            ...context
        });
    },

    logDatabaseOperation: (operation, table, details = {}) => {
        const dbLogger = createComponentLogger('database');
        dbLogger.info('Database operation', {
            operation,
            table,
            ...details
        });
    },

    logEmailProcessing: (emailId, action, details = {}) => {
        const emailLogger = createComponentLogger('email');
        emailLogger.info('Email processing', {
            emailId,
            action,
            ...details
        });
    },

    logWorkflowExecution: (workflowId, step, details = {}) => {
        const workflowLogger = createComponentLogger('workflow');
        workflowLogger.info('Workflow execution', {
            workflowId,
            step,
            ...details
        });
    },

    // Performance logging
    logPerformance: (operation, duration, details = {}) => {
        logger.info('Performance metric', {
            operation,
            duration,
            unit: 'ms',
            ...details
        });
    },

    // Security logging
    logSecurityEvent: (event, details = {}) => {
        logger.warn('Security event', {
            event,
            ...details
        });
    }
};
