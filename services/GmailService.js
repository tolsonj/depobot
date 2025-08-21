/**
 * Gmail Service
 * Handles Gmail API integration for polling emails
 */

const { google } = require('googleapis');
const { logger, emailLogger } = require('../config/logging-config');

class GmailService {
    constructor() {
        this.auth = null;
        this.gmail = null;
        this.isAuthenticated = false;
        this.lastPollTime = null;
        this.pollInterval = null;
        this.isPolling = false;

        // Gmail API configuration
        this.scopes = [
            'https://www.googleapis.com/auth/gmail.readonly',
            'https://www.googleapis.com/auth/gmail.modify'
        ];

        this.credentials = {
            client_id: process.env.GMAIL_API_CLIENT_ID,
            client_secret: process.env.GMAIL_API_CLIENT_SECRET,
            refresh_token: process.env.GMAIL_API_REFRESH_TOKEN
        };
    }

    /**
     * Initialize Gmail API authentication
     */
    async initialize() {
        try {
            emailLogger.info('Initializing Gmail service...');

            // Check if credentials are available
            if (!this.credentials.client_id || !this.credentials.client_secret || !this.credentials.refresh_token) {
                throw new Error('Gmail API credentials not configured. Please set GMAIL_API_CLIENT_ID, GMAIL_API_CLIENT_SECRET, and GMAIL_API_REFRESH_TOKEN environment variables.');
            }

            // Create OAuth2 client
            this.auth = new google.auth.OAuth2(
                this.credentials.client_id,
                this.credentials.client_secret
            );

            // Set refresh token
            this.auth.setCredentials({
                refresh_token: this.credentials.refresh_token
            });

            // Create Gmail API client
            this.gmail = google.gmail({ version: 'v1', auth: this.auth });

            // Test authentication
            await this.testAuthentication();

            this.isAuthenticated = true;
            emailLogger.info('Gmail service initialized successfully');

            return true;

        } catch (error) {
            emailLogger.error('Failed to initialize Gmail service', { error: error.message });
            throw error;
        }
    }

    /**
     * Test Gmail API authentication
     */
    async testAuthentication() {
        try {
            const response = await this.gmail.users.getProfile({
                userId: 'me'
            });

            emailLogger.info('Gmail authentication test successful', {
                email: response.data.emailAddress,
                messagesTotal: response.data.messagesTotal,
                threadsTotal: response.data.threadsTotal
            });

            return response.data;

        } catch (error) {
            emailLogger.error('Gmail authentication test failed', { error: error.message });
            throw error;
        }
    }

    /**
     * Get emails from a specific time onwards
     */
    async getEmails(fromTime = null, maxResults = 50) {
        try {
            if (!this.isAuthenticated) {
                throw new Error('Gmail service not authenticated. Call initialize() first.');
            }

            emailLogger.info('Fetching emails from Gmail', { fromTime, maxResults });

            // Build query for emails
            let query = 'is:unread';
            if (fromTime) {
                const afterDate = new Date(fromTime).toISOString();
                query += ` after:${afterDate}`;
            }

            // Get email IDs
            const listResponse = await this.gmail.users.messages.list({
                userId: 'me',
                q: query,
                maxResults: maxResults
            });

            const messages = listResponse.data.messages || [];
            emailLogger.info('Found emails to process', { count: messages.length });

            // Get full email details
            const emails = [];
            for (const message of messages) {
                try {
                    const email = await this.getEmailDetails(message.id);
                    emails.push(email);
                } catch (error) {
                    emailLogger.warn('Failed to get email details', {
                        messageId: message.id,
                        error: error.message
                    });
                }
            }

            emailLogger.info('Successfully retrieved emails', { count: emails.length });
            return emails;

        } catch (error) {
            emailLogger.error('Failed to get emails from Gmail', { error: error.message });
            throw error;
        }
    }

    /**
     * Get detailed information about a specific email
     */
    async getEmailDetails(messageId) {
        try {
            const response = await this.gmail.users.messages.get({
                userId: 'me',
                id: messageId,
                format: 'full'
            });

            const message = response.data;
            const headers = message.payload.headers;

            // Extract email details
            const email = {
                id: message.id,
                threadId: message.threadId,
                labelIds: message.labelIds || [],
                snippet: message.snippet,
                internalDate: message.internalDate,
                sizeEstimate: message.sizeEstimate,
                subject: this.getHeaderValue(headers, 'Subject'),
                from: this.getHeaderValue(headers, 'From'),
                to: this.getHeaderValue(headers, 'To'),
                cc: this.getHeaderValue(headers, 'Cc'),
                date: this.getHeaderValue(headers, 'Date'),
                messageId: this.getHeaderValue(headers, 'Message-ID'),
                contentType: this.getContentType(message.payload),
                body: this.extractBody(message.payload),
                attachments: this.extractAttachments(message.payload)
            };

            emailLogger.debug('Retrieved email details', {
                messageId: email.id,
                subject: email.subject,
                from: email.from
            });

            return email;

        } catch (error) {
            emailLogger.error('Failed to get email details', {
                messageId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Extract header value from email headers
     */
    getHeaderValue(headers, name) {
        const header = headers.find(h => h.name === name);
        return header ? header.value : null;
    }

    /**
     * Get content type from email payload
     */
    getContentType(payload) {
        if (payload.mimeType) {
            return payload.mimeType;
        }

        if (payload.parts && payload.parts.length > 0) {
            return payload.parts[0].mimeType;
        }

        return 'text/plain';
    }

    /**
     * Extract email body from payload
     */
    extractBody(payload) {
        try {
            // Handle multipart messages
            if (payload.parts && payload.parts.length > 0) {
                // Find text/plain or text/html part
                const textPart = payload.parts.find(part =>
                    part.mimeType === 'text/plain' || part.mimeType === 'text/html'
                );

                if (textPart && textPart.body && textPart.body.data) {
                    return Buffer.from(textPart.body.data, 'base64').toString('utf-8');
                }
            }

            // Handle simple messages
            if (payload.body && payload.body.data) {
                return Buffer.from(payload.body.data, 'base64').toString('utf-8');
            }

            return '';

        } catch (error) {
            emailLogger.warn('Failed to extract email body', { error: error.message });
            return '';
        }
    }

    /**
     * Extract attachment information from email
     */
    extractAttachments(payload) {
        const attachments = [];

        const extractFromPart = (part) => {
            if (part.filename && part.body && part.body.attachmentId) {
                attachments.push({
                    filename: part.filename,
                    mimeType: part.mimeType,
                    size: part.body.size,
                    attachmentId: part.body.attachmentId
                });
            }
        };

        // Check main payload
        extractFromPart(payload);

        // Check parts recursively
        if (payload.parts) {
            payload.parts.forEach(part => {
                extractFromPart(part);
                if (part.parts) {
                    part.parts.forEach(subPart => extractFromPart(subPart));
                }
            });
        }

        return attachments;
    }

    /**
     * Mark email as read
     */
    async markAsRead(messageId) {
        try {
            await this.gmail.users.messages.modify({
                userId: 'me',
                id: messageId,
                requestBody: {
                    removeLabelIds: ['UNREAD']
                }
            });

            emailLogger.info('Marked email as read', { messageId });

        } catch (error) {
            emailLogger.error('Failed to mark email as read', {
                messageId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Mark email as unread
     */
    async markAsUnread(messageId) {
        try {
            await this.gmail.users.messages.modify({
                userId: 'me',
                id: messageId,
                requestBody: {
                    addLabelIds: ['UNREAD']
                }
            });

            emailLogger.info('Marked email as unread', { messageId });

        } catch (error) {
            emailLogger.error('Failed to mark email as unread', {
                messageId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Add label to email
     */
    async addLabel(messageId, labelName) {
        try {
            // First, get or create the label
            const labelId = await this.getOrCreateLabel(labelName);

            await this.gmail.users.messages.modify({
                userId: 'me',
                id: messageId,
                requestBody: {
                    addLabelIds: [labelId]
                }
            });

            emailLogger.info('Added label to email', { messageId, labelName });

        } catch (error) {
            emailLogger.error('Failed to add label to email', {
                messageId,
                labelName,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Get or create a label
     */
    async getOrCreateLabel(labelName) {
        try {
            // List existing labels
            const response = await this.gmail.users.labels.list({
                userId: 'me'
            });

            // Check if label already exists
            const existingLabel = response.data.labels.find(label =>
                label.name === labelName
            );

            if (existingLabel) {
                return existingLabel.id;
            }

            // Create new label
            const createResponse = await this.gmail.users.labels.create({
                userId: 'me',
                requestBody: {
                    name: labelName,
                    labelListVisibility: 'labelShow',
                    messageListVisibility: 'show'
                }
            });

            emailLogger.info('Created new label', { labelName, labelId: createResponse.data.id });
            return createResponse.data.id;

        } catch (error) {
            emailLogger.error('Failed to get or create label', {
                labelName,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Start polling for new emails
     */
    async startPolling(intervalMs = 60000, callback = null) {
        if (this.isPolling) {
            emailLogger.warn('Email polling is already running');
            return;
        }

        if (!this.isAuthenticated) {
            throw new Error('Gmail service not authenticated. Call initialize() first.');
        }

        this.isPolling = true;
        this.lastPollTime = new Date();

        emailLogger.info('Starting email polling', { intervalMs });

        this.pollInterval = setInterval(async () => {
            try {
                const emails = await this.getEmails(this.lastPollTime);

                if (emails.length > 0) {
                    emailLogger.info('Found new emails during polling', { count: emails.length });

                    if (callback && typeof callback === 'function') {
                        await callback(emails);
                    }
                }

                this.lastPollTime = new Date();

            } catch (error) {
                emailLogger.error('Error during email polling', { error: error.message });
            }
        }, intervalMs);
    }

    /**
     * Stop polling for emails
     */
    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
            this.isPolling = false;
            emailLogger.info('Stopped email polling');
        }
    }

    /**
     * Get polling status
     */
    getPollingStatus() {
        return {
            isPolling: this.isPolling,
            isAuthenticated: this.isAuthenticated,
            lastPollTime: this.lastPollTime,
            pollInterval: this.pollInterval ? 'active' : 'inactive'
        };
    }

    /**
     * Cleanup resources
     */
    async cleanup() {
        this.stopPolling();
        this.isAuthenticated = false;
        this.auth = null;
        this.gmail = null;
        emailLogger.info('Gmail service cleaned up');
    }
}

module.exports = GmailService;
