/**
 * Reminder Scheduling Service for DepoBot Framework
 * Automated reminder system for pending responses and follow-ups
 */

const { Client } = require('pg');
const { logger, databaseLogger } = require('../config/logging-config');
const DepositionRequest = require('../models/DepositionRequest');
const Participant = require('../models/Participant');
const SchedulingLedger = require('../models/SchedulingLedger');
const ConsensusTrackingService = require('./ConsensusTrackingService');

class ReminderSchedulingService {
    constructor() {
        this.dbConfig = {
            host: process.env.DB_POSTGRESDB_HOST || '127.0.0.1',
            port: process.env.DB_POSTGRESDB_PORT || 5432,
            database: process.env.DEPOBOT_DB_DATABASE || 'depobot',
            user: process.env.DEPOBOT_DB_USER || 'n8n',
            password: process.env.DEPOBOT_DB_PASSWORD || 'n8n',
        };

        // Override with correct credentials if environment variables are set to wrong values
        if (process.env.DEPOBOT_DB_USER === 'depobot') {
            this.dbConfig.user = 'n8n';
            this.dbConfig.password = 'n8n';
        }

        this.depositionRequestModel = new DepositionRequest();
        this.participantModel = new Participant();
        this.schedulingLedgerModel = new SchedulingLedger();
        this.consensusTrackingService = new ConsensusTrackingService();

        // Reminder intervals (in hours)
        this.reminderIntervals = {
            INITIAL: 24,        // 24 hours after initial request
            FIRST_FOLLOWUP: 72, // 3 days after initial request
            SECOND_FOLLOWUP: 120, // 5 days after initial request
            FINAL_FOLLOWUP: 168,  // 7 days after initial request
            URGENT: 12          // 12 hours for urgent reminders
        };

        // Reminder types
        this.reminderTypes = {
            INITIAL_RESPONSE: 'initial_response',
            FOLLOW_UP: 'follow_up',
            URGENT: 'urgent',
            CONSENSUS_PENDING: 'consensus_pending',
            FINAL_NOTICE: 'final_notice',
            CUSTOM: 'custom'
        };

        // Reminder statuses
        this.reminderStatuses = {
            SCHEDULED: 'scheduled',
            SENT: 'sent',
            FAILED: 'failed',
            CANCELLED: 'cancelled'
        };
    }

    /**
     * Schedule a reminder for a participant
     */
    async scheduleReminder(participantId, reminderType, scheduledTime, customMessage = null, metadata = {}) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            // Get participant info
            const participant = await this.participantModel.getById(participantId);
            if (!participant) {
                throw new Error(`Participant with ID ${participantId} not found`);
            }

            // Create reminder record
            const query = `
                INSERT INTO reminder_schedule (
                    participant_id, deposition_id, reminder_type, 
                    scheduled_time, status, custom_message, metadata
                ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING *
            `;

            const values = [
                participantId,
                participant.deposition_id,
                reminderType,
                scheduledTime,
                this.reminderStatuses.SCHEDULED,
                customMessage,
                JSON.stringify(metadata)
            ];

            const result = await client.query(query, values);
            const reminder = result.rows[0];

            // Log the reminder scheduling
            await this.schedulingLedgerModel.create({
                deposition_id: participant.deposition_id,
                event_type: 'reminder_scheduled',
                event_details: JSON.stringify({
                    reminder_id: reminder.id,
                    participant_id: participantId,
                    reminder_type: reminderType,
                    scheduled_time: scheduledTime,
                    participant_email: participant.email
                }),
                actor: 'reminder-scheduling-service',
                actor_domain: 'depobot-framework'
            });

            logger.info('Reminder scheduled', {
                reminder_id: reminder.id,
                participant_id: participantId,
                reminder_type: reminderType,
                scheduled_time: scheduledTime,
                deposition_id: participant.deposition_id,
                duration: Date.now() - startTime
            });

            return reminder;

        } catch (error) {
            logger.error('Failed to schedule reminder', {
                participant_id: participantId,
                reminder_type: reminderType,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Schedule initial reminders for all participants in a deposition
     */
    async scheduleInitialReminders(depositionId) {
        const startTime = Date.now();

        try {
            logger.info('Scheduling initial reminders', { deposition_id: depositionId });

            const participants = await this.participantModel.getByDepositionId(depositionId);
            const scheduledReminders = [];

            for (const participant of participants) {
                // Schedule initial response reminder (24 hours)
                const initialReminderTime = new Date(Date.now() + this.reminderIntervals.INITIAL * 60 * 60 * 1000);
                const initialReminder = await this.scheduleReminder(
                    participant.id,
                    this.reminderTypes.INITIAL_RESPONSE,
                    initialReminderTime,
                    null,
                    { sequence: 1, interval_hours: this.reminderIntervals.INITIAL }
                );
                scheduledReminders.push(initialReminder);

                // Schedule follow-up reminders
                const followUpTimes = [
                    { time: this.reminderIntervals.FIRST_FOLLOWUP, sequence: 2 },
                    { time: this.reminderIntervals.SECOND_FOLLOWUP, sequence: 3 },
                    { time: this.reminderIntervals.FINAL_FOLLOWUP, sequence: 4 }
                ];

                for (const followUp of followUpTimes) {
                    const reminderTime = new Date(Date.now() + followUp.time * 60 * 60 * 1000);
                    const reminderType = followUp.sequence === 4 ?
                        this.reminderTypes.FINAL_NOTICE :
                        this.reminderTypes.FOLLOW_UP;

                    const reminder = await this.scheduleReminder(
                        participant.id,
                        reminderType,
                        reminderTime,
                        null,
                        { sequence: followUp.sequence, interval_hours: followUp.time }
                    );
                    scheduledReminders.push(reminder);
                }
            }

            logger.info('Initial reminders scheduled', {
                deposition_id: depositionId,
                participants_count: participants.length,
                reminders_scheduled: scheduledReminders.length,
                duration: Date.now() - startTime
            });

            return scheduledReminders;

        } catch (error) {
            logger.error('Failed to schedule initial reminders', {
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Get pending reminders that need to be sent
     */
    async getPendingReminders(limitTime = new Date()) {
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT 
                    rs.*,
                    p.email,
                    p.domain,
                    p.role,
                    dr.case_name,
                    dr.deponent_name,
                    dr.status as deposition_status
                FROM reminder_schedule rs
                JOIN participants p ON rs.participant_id = p.id
                JOIN deposition_requests dr ON rs.deposition_id = dr.id
                WHERE rs.status = $1 
                AND rs.scheduled_time <= $2
                ORDER BY rs.scheduled_time ASC
            `;

            const result = await client.query(query, [this.reminderStatuses.SCHEDULED, limitTime]);
            return result.rows;

        } catch (error) {
            databaseLogger.error('Failed to get pending reminders', {
                error: error.message
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Mark reminder as sent
     */
    async markReminderSent(reminderId, sentTime = new Date(), deliveryStatus = 'delivered') {
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                UPDATE reminder_schedule 
                SET status = $1, sent_time = $2, delivery_status = $3
                WHERE id = $4
                RETURNING *
            `;

            const result = await client.query(query, [
                this.reminderStatuses.SENT,
                sentTime,
                deliveryStatus,
                reminderId
            ]);

            const reminder = result.rows[0];

            if (reminder) {
                // Log the reminder sent event
                await this.schedulingLedgerModel.create({
                    deposition_id: reminder.deposition_id,
                    event_type: 'reminder_sent',
                    event_details: JSON.stringify({
                        reminder_id: reminderId,
                        participant_id: reminder.participant_id,
                        reminder_type: reminder.reminder_type,
                        sent_time: sentTime,
                        delivery_status: deliveryStatus
                    }),
                    actor: 'reminder-scheduling-service',
                    actor_domain: 'depobot-framework'
                });
            }

            return reminder;

        } catch (error) {
            databaseLogger.error('Failed to mark reminder as sent', {
                reminder_id: reminderId,
                error: error.message
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Mark reminder as failed
     */
    async markReminderFailed(reminderId, errorMessage, attemptTime = new Date()) {
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                UPDATE reminder_schedule 
                SET status = $1, error_message = $2, last_attempt = $3, attempt_count = COALESCE(attempt_count, 0) + 1
                WHERE id = $4
                RETURNING *
            `;

            const result = await client.query(query, [
                this.reminderStatuses.FAILED,
                errorMessage,
                attemptTime,
                reminderId
            ]);

            const reminder = result.rows[0];

            if (reminder) {
                // Log the reminder failure
                await this.schedulingLedgerModel.create({
                    deposition_id: reminder.deposition_id,
                    event_type: 'reminder_failed',
                    event_details: JSON.stringify({
                        reminder_id: reminderId,
                        participant_id: reminder.participant_id,
                        reminder_type: reminder.reminder_type,
                        error_message: errorMessage,
                        attempt_count: reminder.attempt_count
                    }),
                    actor: 'reminder-scheduling-service',
                    actor_domain: 'depobot-framework'
                });
            }

            return reminder;

        } catch (error) {
            databaseLogger.error('Failed to mark reminder as failed', {
                reminder_id: reminderId,
                error: error.message
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Cancel reminders for a participant (e.g., when they respond)
     */
    async cancelParticipantReminders(participantId, reason = 'participant_responded') {
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                UPDATE reminder_schedule 
                SET status = $1, cancelled_reason = $2, cancelled_time = $3
                WHERE participant_id = $4 AND status = $5
                RETURNING *
            `;

            const result = await client.query(query, [
                this.reminderStatuses.CANCELLED,
                reason,
                new Date(),
                participantId,
                this.reminderStatuses.SCHEDULED
            ]);

            const cancelledReminders = result.rows;

            if (cancelledReminders.length > 0) {
                const participant = await this.participantModel.getById(participantId);

                // Log the reminder cancellation
                await this.schedulingLedgerModel.create({
                    deposition_id: participant.deposition_id,
                    event_type: 'reminders_cancelled',
                    event_details: JSON.stringify({
                        participant_id: participantId,
                        cancelled_count: cancelledReminders.length,
                        reason: reason,
                        reminder_ids: cancelledReminders.map(r => r.id)
                    }),
                    actor: 'reminder-scheduling-service',
                    actor_domain: 'depobot-framework'
                });
            }

            logger.info('Participant reminders cancelled', {
                participant_id: participantId,
                cancelled_count: cancelledReminders.length,
                reason: reason
            });

            return cancelledReminders;

        } catch (error) {
            logger.error('Failed to cancel participant reminders', {
                participant_id: participantId,
                error: error.message
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Schedule consensus pending reminders
     */
    async scheduleConsensusPendingReminders(depositionId) {
        try {
            const consensusStatus = await this.consensusTrackingService.checkConsensusStatus(depositionId);

            if (consensusStatus.consensus_reached) {
                logger.info('Consensus already reached, no reminders needed', { deposition_id: depositionId });
                return [];
            }

            const scheduledReminders = [];

            // Send reminders to participants who haven't responded
            for (const missingParticipant of consensusStatus.missing_responses) {
                const reminderTime = new Date(Date.now() + this.reminderIntervals.URGENT * 60 * 60 * 1000);

                const reminder = await this.scheduleReminder(
                    missingParticipant.participant_id,
                    this.reminderTypes.CONSENSUS_PENDING,
                    reminderTime,
                    'Consensus is pending - your response is needed to finalize the deposition scheduling.',
                    {
                        consensus_status: 'pending',
                        missing_responses_count: consensusStatus.missing_responses.length,
                        agreement_percentage: consensusStatus.agreement_percentage
                    }
                );

                scheduledReminders.push(reminder);
            }

            return scheduledReminders;

        } catch (error) {
            logger.error('Failed to schedule consensus pending reminders', {
                deposition_id: depositionId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Get reminder statistics
     */
    async getReminderStatistics(depositionId = null) {
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            let query = `
                SELECT 
                    reminder_type,
                    status,
                    COUNT(*) as count,
                    AVG(EXTRACT(EPOCH FROM (sent_time - scheduled_time))/60) as avg_delay_minutes
                FROM reminder_schedule
            `;

            const values = [];
            if (depositionId) {
                query += ' WHERE deposition_id = $1';
                values.push(depositionId);
            }

            query += ' GROUP BY reminder_type, status ORDER BY reminder_type, status';

            const result = await client.query(query, values);
            return result.rows;

        } catch (error) {
            databaseLogger.error('Failed to get reminder statistics', {
                deposition_id: depositionId,
                error: error.message
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Clean up old reminders
     */
    async cleanupOldReminders(daysToKeep = 30) {
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

            const query = `
                DELETE FROM reminder_schedule 
                WHERE created_at < $1 AND status IN ($2, $3, $4)
                RETURNING COUNT(*) as deleted_count
            `;

            const result = await client.query(query, [
                cutoffDate,
                this.reminderStatuses.SENT,
                this.reminderStatuses.FAILED,
                this.reminderStatuses.CANCELLED
            ]);

            const deletedCount = parseInt(result.rows[0].deleted_count);

            logger.info('Old reminders cleaned up', {
                deleted_count: deletedCount,
                cutoff_date: cutoffDate
            });

            return deletedCount;

        } catch (error) {
            logger.error('Failed to cleanup old reminders', {
                error: error.message
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Process pending reminders (to be called by scheduler)
     */
    async processPendingReminders() {
        const startTime = Date.now();

        try {
            const pendingReminders = await this.getPendingReminders();

            logger.info('Processing pending reminders', {
                pending_count: pendingReminders.length
            });

            const results = {
                processed: 0,
                sent: 0,
                failed: 0,
                skipped: 0
            };

            for (const reminder of pendingReminders) {
                results.processed++;

                try {
                    // Check if deposition is still active
                    if (reminder.deposition_status !== 'Active') {
                        await this.markReminderFailed(
                            reminder.id,
                            `Deposition status is ${reminder.deposition_status}`
                        );
                        results.skipped++;
                        continue;
                    }

                    // Here you would integrate with your email sending service
                    // For now, we'll just mark as sent
                    await this.markReminderSent(reminder.id);
                    results.sent++;

                } catch (error) {
                    await this.markReminderFailed(reminder.id, error.message);
                    results.failed++;
                }
            }

            logger.info('Pending reminders processed', {
                ...results,
                duration: Date.now() - startTime
            });

            return results;

        } catch (error) {
            logger.error('Failed to process pending reminders', {
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }
}

module.exports = ReminderSchedulingService;
