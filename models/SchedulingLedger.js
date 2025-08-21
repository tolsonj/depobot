/**
 * SchedulingLedger Model
 * Handles all operations related to scheduling events and audit logs
 */

const { Client } = require('pg');
const { logger, databaseLogger } = require('../config/logging-config');

class SchedulingLedger {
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
    }

    /**
     * Create a new scheduling ledger entry
     */
    async create(ledgerData) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                INSERT INTO scheduling_ledger (
                    deposition_id, event_type, event_details, 
                    actor, actor_domain
                ) VALUES ($1, $2, $3, $4, $5)
                RETURNING *
            `;

            const values = [
                ledgerData.deposition_id,
                ledgerData.event_type,
                ledgerData.event_details,
                ledgerData.actor,
                ledgerData.actor_domain
            ];

            const result = await client.query(query, values);
            const ledgerEntry = result.rows[0];

            databaseLogger.info('Scheduling ledger entry created', {
                operation: 'CREATE',
                table: 'scheduling_ledger',
                id: ledgerEntry.id,
                event_type: ledgerEntry.event_type,
                deposition_id: ledgerEntry.deposition_id,
                duration: Date.now() - startTime
            });

            return ledgerEntry;

        } catch (error) {
            databaseLogger.error('Failed to create scheduling ledger entry', {
                operation: 'CREATE',
                table: 'scheduling_ledger',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get a scheduling ledger entry by ID
     */
    async getById(id) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT * FROM scheduling_ledger 
                WHERE id = $1
            `;

            const result = await client.query(query, [id]);
            const ledgerEntry = result.rows[0];

            databaseLogger.info('Scheduling ledger entry retrieved', {
                operation: 'READ',
                table: 'scheduling_ledger',
                id: id,
                found: !!ledgerEntry,
                duration: Date.now() - startTime
            });

            return ledgerEntry;

        } catch (error) {
            databaseLogger.error('Failed to get scheduling ledger entry', {
                operation: 'READ',
                table: 'scheduling_ledger',
                id: id,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get all scheduling ledger entries for a deposition
     */
    async getByDepositionId(depositionId) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT * FROM scheduling_ledger 
                WHERE deposition_id = $1
                ORDER BY created_at DESC
            `;

            const result = await client.query(query, [depositionId]);
            const ledgerEntries = result.rows;

            databaseLogger.info('Scheduling ledger entries retrieved by deposition ID', {
                operation: 'READ_BY_DEPOSITION',
                table: 'scheduling_ledger',
                deposition_id: depositionId,
                count: ledgerEntries.length,
                duration: Date.now() - startTime
            });

            return ledgerEntries;

        } catch (error) {
            databaseLogger.error('Failed to get scheduling ledger entries by deposition ID', {
                operation: 'READ_BY_DEPOSITION',
                table: 'scheduling_ledger',
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get all scheduling ledger entries with optional filtering
     */
    async getAll(filters = {}) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            let query = 'SELECT * FROM scheduling_ledger WHERE 1=1';
            const values = [];
            let paramCount = 0;

            // Add filters
            if (filters.event_type) {
                paramCount++;
                query += ` AND event_type = $${paramCount}`;
                values.push(filters.event_type);
            }

            if (filters.actor) {
                paramCount++;
                query += ` AND actor = $${paramCount}`;
                values.push(filters.actor);
            }

            if (filters.actor_domain) {
                paramCount++;
                query += ` AND actor_domain = $${paramCount}`;
                values.push(filters.actor_domain);
            }

            if (filters.start_date) {
                paramCount++;
                query += ` AND created_at >= $${paramCount}`;
                values.push(filters.start_date);
            }

            if (filters.end_date) {
                paramCount++;
                query += ` AND created_at <= $${paramCount}`;
                values.push(filters.end_date);
            }

            // Add ordering
            query += ' ORDER BY created_at DESC';

            // Add limit if specified
            if (filters.limit) {
                paramCount++;
                query += ` LIMIT $${paramCount}`;
                values.push(filters.limit);
            }

            const result = await client.query(query, values);
            const ledgerEntries = result.rows;

            databaseLogger.info('Scheduling ledger entries retrieved', {
                operation: 'READ_ALL',
                table: 'scheduling_ledger',
                count: ledgerEntries.length,
                filters: filters,
                duration: Date.now() - startTime
            });

            return ledgerEntries;

        } catch (error) {
            databaseLogger.error('Failed to get scheduling ledger entries', {
                operation: 'READ_ALL',
                table: 'scheduling_ledger',
                filters: filters,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get recent scheduling ledger entries
     */
    async getRecent(limit = 100) {
        return this.getAll({ limit });
    }

    /**
     * Get scheduling ledger entries by event type
     */
    async getByEventType(eventType) {
        return this.getAll({ event_type: eventType });
    }

    /**
     * Get scheduling ledger entries by actor
     */
    async getByActor(actor) {
        return this.getAll({ actor });
    }

    /**
     * Get scheduling ledger entries by actor domain
     */
    async getByActorDomain(actorDomain) {
        return this.getAll({ actor_domain: actorDomain });
    }

    /**
     * Get scheduling ledger entries within a date range
     */
    async getByDateRange(startDate, endDate) {
        return this.getAll({ start_date: startDate, end_date: endDate });
    }

    /**
     * Get today's scheduling ledger entries
     */
    async getToday() {
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);

        return this.getByDateRange(startOfDay, endOfDay);
    }

    /**
     * Get this week's scheduling ledger entries
     */
    async getThisWeek() {
        const today = new Date();
        const startOfWeek = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
        const endOfWeek = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() + 6, 23, 59, 59);

        return this.getByDateRange(startOfWeek, endOfWeek);
    }

    /**
     * Get this month's scheduling ledger entries
     */
    async getThisMonth() {
        const today = new Date();
        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59);

        return this.getByDateRange(startOfMonth, endOfMonth);
    }

    /**
     * Log a deposition request creation
     */
    async logDepositionRequestCreated(depositionId, actor, actorDomain, details = {}) {
        return this.create({
            deposition_id: depositionId,
            event_type: 'deposition_request_created',
            event_details: JSON.stringify(details),
            actor: actor,
            actor_domain: actorDomain
        });
    }

    /**
     * Log a participant response
     */
    async logParticipantResponse(depositionId, participantId, response, actor, actorDomain, details = {}) {
        return this.create({
            deposition_id: depositionId,
            event_type: 'participant_response',
            event_details: JSON.stringify({
                participant_id: participantId,
                response: response,
                ...details
            }),
            actor: actor,
            actor_domain: actorDomain
        });
    }

    /**
     * Log a scheduling update
     */
    async logSchedulingUpdate(depositionId, updateType, actor, actorDomain, details = {}) {
        return this.create({
            deposition_id: depositionId,
            event_type: 'scheduling_update',
            event_details: JSON.stringify({
                update_type: updateType,
                ...details
            }),
            actor: actor,
            actor_domain: actorDomain
        });
    }

    /**
     * Log a consensus reached event
     */
    async logConsensusReached(depositionId, actor, actorDomain, details = {}) {
        return this.create({
            deposition_id: depositionId,
            event_type: 'consensus_reached',
            event_details: JSON.stringify(details),
            actor: actor,
            actor_domain: actorDomain
        });
    }

    /**
     * Log a deposition confirmation
     */
    async logDepositionConfirmed(depositionId, actor, actorDomain, details = {}) {
        return this.create({
            deposition_id: depositionId,
            event_type: 'deposition_confirmed',
            event_details: JSON.stringify(details),
            actor: actor,
            actor_domain: actorDomain
        });
    }

    /**
     * Log a deposition cancellation
     */
    async logDepositionCancelled(depositionId, reason, actor, actorDomain, details = {}) {
        return this.create({
            deposition_id: depositionId,
            event_type: 'deposition_cancelled',
            event_details: JSON.stringify({
                reason: reason,
                ...details
            }),
            actor: actor,
            actor_domain: actorDomain
        });
    }

    /**
     * Log a system event
     */
    async logSystemEvent(eventType, actor, actorDomain, details = {}) {
        return this.create({
            deposition_id: null,
            event_type: eventType,
            event_details: JSON.stringify(details),
            actor: actor,
            actor_domain: actorDomain
        });
    }

    /**
     * Get statistics for scheduling ledger
     */
    async getStatistics() {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT 
                    event_type,
                    COUNT(*) as count,
                    MIN(created_at) as first_event,
                    MAX(created_at) as last_event
                FROM scheduling_ledger 
                GROUP BY event_type
                ORDER BY count DESC
            `;

            const result = await client.query(query);
            const statistics = result.rows;

            databaseLogger.info('Scheduling ledger statistics retrieved', {
                operation: 'STATISTICS',
                table: 'scheduling_ledger',
                duration: Date.now() - startTime
            });

            return statistics;

        } catch (error) {
            databaseLogger.error('Failed to get scheduling ledger statistics', {
                operation: 'STATISTICS',
                table: 'scheduling_ledger',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get activity summary for a deposition
     */
    async getDepositionActivitySummary(depositionId) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT 
                    event_type,
                    COUNT(*) as count,
                    MIN(created_at) as first_occurrence,
                    MAX(created_at) as last_occurrence
                FROM scheduling_ledger 
                WHERE deposition_id = $1
                GROUP BY event_type
                ORDER BY last_occurrence DESC
            `;

            const result = await client.query(query, [depositionId]);
            const summary = result.rows;

            databaseLogger.info('Deposition activity summary retrieved', {
                operation: 'ACTIVITY_SUMMARY',
                table: 'scheduling_ledger',
                deposition_id: depositionId,
                duration: Date.now() - startTime
            });

            return summary;

        } catch (error) {
            databaseLogger.error('Failed to get deposition activity summary', {
                operation: 'ACTIVITY_SUMMARY',
                table: 'scheduling_ledger',
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Clean up old ledger entries (for maintenance)
     */
    async cleanupOldEntries(daysToKeep = 365) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

            const query = `
                DELETE FROM scheduling_ledger 
                WHERE created_at < $1
                RETURNING COUNT(*) as deleted_count
            `;

            const result = await client.query(query, [cutoffDate]);
            const deletedCount = parseInt(result.rows[0].deleted_count);

            databaseLogger.info('Old scheduling ledger entries cleaned up', {
                operation: 'CLEANUP',
                table: 'scheduling_ledger',
                deleted_count: deletedCount,
                cutoff_date: cutoffDate,
                duration: Date.now() - startTime
            });

            return deletedCount;

        } catch (error) {
            databaseLogger.error('Failed to cleanup old scheduling ledger entries', {
                operation: 'CLEANUP',
                table: 'scheduling_ledger',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }
}

module.exports = SchedulingLedger;
