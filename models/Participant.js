/**
 * Participant Model
 * Handles all operations related to deposition participants
 */

const { Client } = require('pg');
const { logger, databaseLogger } = require('../config/logging-config');

class Participant {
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
     * Create a new participant
     */
    async create(participantData) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                INSERT INTO participants (
                    deposition_id, email, domain, role
                ) VALUES ($1, $2, $3, $4)
                RETURNING *
            `;

            const values = [
                participantData.deposition_id,
                participantData.email,
                participantData.domain || 'unknown',
                participantData.role
            ];

            const result = await client.query(query, values);
            const participant = result.rows[0];

            databaseLogger.info('Participant created', {
                operation: 'CREATE',
                table: 'participants',
                id: participant.id,
                deposition_id: participant.deposition_id,
                name: participant.name,
                duration: Date.now() - startTime
            });

            return participant;

        } catch (error) {
            databaseLogger.error('Failed to create participant', {
                operation: 'CREATE',
                table: 'participants',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get a participant by ID
     */
    async getById(id) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT * FROM participants 
                WHERE id = $1
            `;

            const result = await client.query(query, [id]);
            const participant = result.rows[0];

            databaseLogger.info('Participant retrieved', {
                operation: 'READ',
                table: 'participants',
                id: id,
                found: !!participant,
                duration: Date.now() - startTime
            });

            return participant;

        } catch (error) {
            databaseLogger.error('Failed to get participant', {
                operation: 'READ',
                table: 'participants',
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
     * Get all participants for a deposition
     */
    async getByDepositionId(depositionId) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT * FROM participants 
                WHERE deposition_id = $1
                ORDER BY added_at ASC
            `;

            const result = await client.query(query, [depositionId]);
            const participants = result.rows;

            databaseLogger.info('Participants retrieved by deposition ID', {
                operation: 'READ_BY_DEPOSITION',
                table: 'participants',
                deposition_id: depositionId,
                count: participants.length,
                duration: Date.now() - startTime
            });

            return participants;

        } catch (error) {
            databaseLogger.error('Failed to get participants by deposition ID', {
                operation: 'READ_BY_DEPOSITION',
                table: 'participants',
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
     * Get all participants with optional filtering
     */
    async getAll(filters = {}) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            let query = 'SELECT * FROM participants WHERE 1=1';
            const values = [];
            let paramCount = 0;

            // Add filters
            if (filters.role) {
                paramCount++;
                query += ` AND role = $${paramCount}`;
                values.push(filters.role);
            }

            if (filters.domain) {
                paramCount++;
                query += ` AND domain = $${paramCount}`;
                values.push(filters.domain);
            }

            if (filters.email) {
                paramCount++;
                query += ` AND email ILIKE $${paramCount}`;
                values.push(`%${filters.email}%`);
            }

            // Add ordering
            query += ' ORDER BY added_at DESC';

            const result = await client.query(query, values);
            const participants = result.rows;

            databaseLogger.info('Participants retrieved', {
                operation: 'READ_ALL',
                table: 'participants',
                count: participants.length,
                filters: filters,
                duration: Date.now() - startTime
            });

            return participants;

        } catch (error) {
            databaseLogger.error('Failed to get participants', {
                operation: 'READ_ALL',
                table: 'participants',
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
     * Update a participant
     */
    async update(id, updateData) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            // Build dynamic update query
            const updateFields = [];
            const values = [];
            let paramCount = 0;

            Object.keys(updateData).forEach(key => {
                if (key !== 'id' && key !== 'created_at') {
                    paramCount++;
                    updateFields.push(`${key} = $${paramCount}`);
                    values.push(updateData[key]);
                }
            });

            if (updateFields.length === 0) {
                throw new Error('No valid fields to update');
            }

            // Note: Current schema doesn't have updated_at, so we'll skip it

            // Add ID parameter
            paramCount++;
            values.push(id);

            const query = `
                UPDATE participants 
                SET ${updateFields.join(', ')}
                WHERE id = $${paramCount}
                RETURNING *
            `;

            const result = await client.query(query, values);
            const updatedParticipant = result.rows[0];

            if (!updatedParticipant) {
                throw new Error(`Participant with ID ${id} not found`);
            }

            databaseLogger.info('Participant updated', {
                operation: 'UPDATE',
                table: 'participants',
                id: id,
                updated_fields: Object.keys(updateData),
                duration: Date.now() - startTime
            });

            return updatedParticipant;

        } catch (error) {
            databaseLogger.error('Failed to update participant', {
                operation: 'UPDATE',
                table: 'participants',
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
     * Delete a participant
     */
    async delete(id) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                DELETE FROM participants 
                WHERE id = $1
                RETURNING *
            `;

            const result = await client.query(query, [id]);
            const deletedParticipant = result.rows[0];

            if (!deletedParticipant) {
                throw new Error(`Participant with ID ${id} not found`);
            }

            databaseLogger.info('Participant deleted', {
                operation: 'DELETE',
                table: 'participants',
                id: id,
                duration: Date.now() - startTime
            });

            return deletedParticipant;

        } catch (error) {
            databaseLogger.error('Failed to delete participant', {
                operation: 'DELETE',
                table: 'participants',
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
     * Update participant status
     */
    async updateStatus(id, status) {
        return this.update(id, { status });
    }

    /**
     * Get participants by role
     */
    async getByRole(role) {
        return this.getAll({ role });
    }

    /**
     * Get participants by domain
     */
    async getByDomain(domain) {
        return this.getAll({ domain });
    }

    /**
     * Search participants by email
     */
    async searchByEmail(email) {
        return this.getAll({ email });
    }

    /**
     * Get attorneys
     */
    async getAttorneys() {
        return this.getByRole('attorney');
    }

    /**
     * Get witnesses
     */
    async getWitnesses() {
        return this.getByRole('witness');
    }

    /**
     * Get court reporters
     */
    async getCourtReporters() {
        return this.getByRole('court_reporter');
    }

    /**
     * Get videographers
     */
    async getVideographers() {
        return this.getByRole('videographer');
    }

    /**
     * Get interpreters
     */
    async getInterpreters() {
        return this.getByRole('interpreter');
    }

    /**
     * Get statistics for participants
     */
    async getStatistics() {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT 
                    role,
                    domain,
                    COUNT(*) as count
                FROM participants 
                GROUP BY role, domain
                ORDER BY role, domain
            `;

            const result = await client.query(query);
            const statistics = result.rows;

            databaseLogger.info('Participant statistics retrieved', {
                operation: 'STATISTICS',
                table: 'participants',
                duration: Date.now() - startTime
            });

            return statistics;

        } catch (error) {
            databaseLogger.error('Failed to get participant statistics', {
                operation: 'STATISTICS',
                table: 'participants',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Bulk create participants for a deposition
     */
    async bulkCreate(depositionId, participantsData) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const createdParticipants = [];

            for (const participantData of participantsData) {
                const participant = await this.create({
                    ...participantData,
                    deposition_id: depositionId
                });
                createdParticipants.push(participant);
            }

            databaseLogger.info('Participants bulk created', {
                operation: 'BULK_CREATE',
                table: 'participants',
                deposition_id: depositionId,
                count: createdParticipants.length,
                duration: Date.now() - startTime
            });

            return createdParticipants;

        } catch (error) {
            databaseLogger.error('Failed to bulk create participants', {
                operation: 'BULK_CREATE',
                table: 'participants',
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }
}

module.exports = Participant;
