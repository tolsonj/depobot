/**
 * DepositionRequest Model
 * Handles all operations related to deposition requests
 */

const { Client } = require('pg');
const { logger, databaseLogger } = require('../config/logging-config');

class DepositionRequest {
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
     * Create a new deposition request
     */
    async create(requestData) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                INSERT INTO deposition_requests (
                    request_id, case_name, deponent_name,
                    date_range_text, interpreted_date_range, status,
                    initiating_email, initiating_domain
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                RETURNING *
            `;

            const values = [
                requestData.case_number || `REQ-${Date.now()}`,
                requestData.case_name,
                requestData.deponent_name || 'Unknown',
                requestData.date_range_text || requestData.requested_date || 'TBD',
                requestData.interpreted_date_range || null,
                requestData.status || 'Active',
                requestData.initiating_email,
                requestData.initiating_domain || 'unknown'
            ];

            const result = await client.query(query, values);
            const depositionRequest = result.rows[0];

            databaseLogger.info('Deposition request created', {
                operation: 'CREATE',
                table: 'deposition_requests',
                id: depositionRequest.id,
                case_number: depositionRequest.case_number,
                duration: Date.now() - startTime
            });

            return depositionRequest;

        } catch (error) {
            databaseLogger.error('Failed to create deposition request', {
                operation: 'CREATE',
                table: 'deposition_requests',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get a deposition request by ID
     */
    async getById(id) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT * FROM deposition_requests 
                WHERE id = $1
            `;

            const result = await client.query(query, [id]);
            const depositionRequest = result.rows[0];

            databaseLogger.info('Deposition request retrieved', {
                operation: 'READ',
                table: 'deposition_requests',
                id: id,
                found: !!depositionRequest,
                duration: Date.now() - startTime
            });

            return depositionRequest;

        } catch (error) {
            databaseLogger.error('Failed to get deposition request', {
                operation: 'READ',
                table: 'deposition_requests',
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
     * Get all deposition requests with optional filtering
     */
    async getAll(filters = {}) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            let query = 'SELECT * FROM deposition_requests WHERE 1=1';
            const values = [];
            let paramCount = 0;

            // Add filters
            if (filters.status) {
                paramCount++;
                query += ` AND status = $${paramCount}`;
                values.push(filters.status);
            }

            if (filters.initiating_domain) {
                paramCount++;
                query += ` AND initiating_domain = $${paramCount}`;
                values.push(filters.initiating_domain);
            }

            if (filters.request_id) {
                paramCount++;
                query += ` AND request_id ILIKE $${paramCount}`;
                values.push(`%${filters.request_id}%`);
            }

            // Add ordering
            query += ' ORDER BY created_at DESC';

            const result = await client.query(query, values);
            const depositionRequests = result.rows;

            databaseLogger.info('Deposition requests retrieved', {
                operation: 'READ_ALL',
                table: 'deposition_requests',
                count: depositionRequests.length,
                filters: filters,
                duration: Date.now() - startTime
            });

            return depositionRequests;

        } catch (error) {
            databaseLogger.error('Failed to get deposition requests', {
                operation: 'READ_ALL',
                table: 'deposition_requests',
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
     * Update a deposition request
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

            // Add updated_at timestamp
            paramCount++;
            updateFields.push(`updated_at = $${paramCount}`);
            values.push(new Date());

            // Add ID parameter
            paramCount++;
            values.push(id);

            const query = `
                UPDATE deposition_requests 
                SET ${updateFields.join(', ')}
                WHERE id = $${paramCount}
                RETURNING *
            `;

            const result = await client.query(query, values);
            const updatedRequest = result.rows[0];

            if (!updatedRequest) {
                throw new Error(`Deposition request with ID ${id} not found`);
            }

            databaseLogger.info('Deposition request updated', {
                operation: 'UPDATE',
                table: 'deposition_requests',
                id: id,
                updated_fields: Object.keys(updateData),
                duration: Date.now() - startTime
            });

            return updatedRequest;

        } catch (error) {
            databaseLogger.error('Failed to update deposition request', {
                operation: 'UPDATE',
                table: 'deposition_requests',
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
     * Delete a deposition request
     */
    async delete(id) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                DELETE FROM deposition_requests 
                WHERE id = $1
                RETURNING *
            `;

            const result = await client.query(query, [id]);
            const deletedRequest = result.rows[0];

            if (!deletedRequest) {
                throw new Error(`Deposition request with ID ${id} not found`);
            }

            databaseLogger.info('Deposition request deleted', {
                operation: 'DELETE',
                table: 'deposition_requests',
                id: id,
                duration: Date.now() - startTime
            });

            return deletedRequest;

        } catch (error) {
            databaseLogger.error('Failed to delete deposition request', {
                operation: 'DELETE',
                table: 'deposition_requests',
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
     * Update status of a deposition request
     */
    async updateStatus(id, status) {
        return this.update(id, { status });
    }

    /**
     * Get deposition requests by status
     */
    async getByStatus(status) {
        return this.getAll({ status });
    }

    /**
     * Get deposition requests by initiating domain
     */
    async getByInitiatingDomain(domain) {
        return this.getAll({ initiating_domain: domain });
    }

    /**
     * Search deposition requests by request ID
     */
    async searchByRequestId(requestId) {
        return this.getAll({ request_id: requestId });
    }

    /**
     * Get pending deposition requests
     */
    async getPending() {
        return this.getByStatus('pending');
    }

    /**
     * Get approved deposition requests
     */
    async getApproved() {
        return this.getByStatus('approved');
    }

    /**
     * Get rejected deposition requests
     */
    async getRejected() {
        return this.getByStatus('rejected');
    }

    /**
     * Get completed deposition requests
     */
    async getCompleted() {
        return this.getByStatus('completed');
    }

    /**
     * Get statistics for deposition requests
     */
    async getStatistics() {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT 
                    status,
                    COUNT(*) as count,
                    AVG(EXTRACT(EPOCH FROM (updated_at - created_at))/3600) as avg_processing_hours
                FROM deposition_requests 
                GROUP BY status
            `;

            const result = await client.query(query);
            const statistics = result.rows;

            databaseLogger.info('Deposition request statistics retrieved', {
                operation: 'STATISTICS',
                table: 'deposition_requests',
                duration: Date.now() - startTime
            });

            return statistics;

        } catch (error) {
            databaseLogger.error('Failed to get deposition request statistics', {
                operation: 'STATISTICS',
                table: 'deposition_requests',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }
}

module.exports = DepositionRequest;
