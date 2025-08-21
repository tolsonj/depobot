/**
 * ApprovedDomain Model
 * Handles all operations related to approved domains
 */

const { Client } = require('pg');
const { logger, databaseLogger } = require('../config/logging-config');

class ApprovedDomain {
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
     * Create a new approved domain
     */
    async create(domainData) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                INSERT INTO approved_domains (
                    domain_name, status, description, added_date
                ) VALUES ($1, $2, $3, NOW())
                RETURNING *
            `;

            const values = [
                domainData.domain_name,
                domainData.status || 'Active',
                domainData.description
            ];

            const result = await client.query(query, values);
            const approvedDomain = result.rows[0];

            databaseLogger.info('Approved domain created', {
                operation: 'CREATE',
                table: 'approved_domains',
                id: approvedDomain.id,
                domain_name: approvedDomain.domain_name,
                duration: Date.now() - startTime
            });

            return approvedDomain;

        } catch (error) {
            databaseLogger.error('Failed to create approved domain', {
                operation: 'CREATE',
                table: 'approved_domains',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get an approved domain by ID
     */
    async getById(id) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT * FROM approved_domains 
                WHERE id = $1
            `;

            const result = await client.query(query, [id]);
            const approvedDomain = result.rows[0];

            databaseLogger.info('Approved domain retrieved', {
                operation: 'READ',
                table: 'approved_domains',
                id: id,
                found: !!approvedDomain,
                duration: Date.now() - startTime
            });

            return approvedDomain;

        } catch (error) {
            databaseLogger.error('Failed to get approved domain', {
                operation: 'READ',
                table: 'approved_domains',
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
     * Get an approved domain by domain name
     */
    async getByDomainName(domainName) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT * FROM approved_domains 
                WHERE domain_name = $1
            `;

            const result = await client.query(query, [domainName]);
            const approvedDomain = result.rows[0];

            databaseLogger.info('Approved domain retrieved by domain name', {
                operation: 'READ_BY_DOMAIN',
                table: 'approved_domains',
                domain_name: domainName,
                found: !!approvedDomain,
                duration: Date.now() - startTime
            });

            return approvedDomain;

        } catch (error) {
            databaseLogger.error('Failed to get approved domain by domain name', {
                operation: 'READ_BY_DOMAIN',
                table: 'approved_domains',
                domain_name: domainName,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Check if a domain is approved
     */
    async isDomainApproved(domainName) {
        const approvedDomain = await this.getByDomainName(domainName);
        return approvedDomain && approvedDomain.status === 'Active';
    }

    /**
     * Get all approved domains with optional filtering
     */
    async getAll(filters = {}) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            let query = 'SELECT * FROM approved_domains WHERE 1=1';
            const values = [];
            let paramCount = 0;

            // Add filters
            if (filters.status) {
                paramCount++;
                query += ` AND status = $${paramCount}`;
                values.push(filters.status);
            }

            // Note: firm_name column doesn't exist in current schema

            if (filters.domain_name) {
                paramCount++;
                query += ` AND domain_name ILIKE $${paramCount}`;
                values.push(`%${filters.domain_name}%`);
            }

            // Add ordering
            query += ' ORDER BY domain_name ASC';

            const result = await client.query(query, values);
            const approvedDomains = result.rows;

            databaseLogger.info('Approved domains retrieved', {
                operation: 'READ_ALL',
                table: 'approved_domains',
                count: approvedDomains.length,
                filters: filters,
                duration: Date.now() - startTime
            });

            return approvedDomains;

        } catch (error) {
            databaseLogger.error('Failed to get approved domains', {
                operation: 'READ_ALL',
                table: 'approved_domains',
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
     * Update an approved domain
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
                UPDATE approved_domains 
                SET ${updateFields.join(', ')}
                WHERE id = $${paramCount}
                RETURNING *
            `;

            const result = await client.query(query, values);
            const updatedDomain = result.rows[0];

            if (!updatedDomain) {
                throw new Error(`Approved domain with ID ${id} not found`);
            }

            databaseLogger.info('Approved domain updated', {
                operation: 'UPDATE',
                table: 'approved_domains',
                id: id,
                updated_fields: Object.keys(updateData),
                duration: Date.now() - startTime
            });

            return updatedDomain;

        } catch (error) {
            databaseLogger.error('Failed to update approved domain', {
                operation: 'UPDATE',
                table: 'approved_domains',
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
     * Delete an approved domain
     */
    async delete(id) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                DELETE FROM approved_domains 
                WHERE id = $1
                RETURNING *
            `;

            const result = await client.query(query, [id]);
            const deletedDomain = result.rows[0];

            if (!deletedDomain) {
                throw new Error(`Approved domain with ID ${id} not found`);
            }

            databaseLogger.info('Approved domain deleted', {
                operation: 'DELETE',
                table: 'approved_domains',
                id: id,
                duration: Date.now() - startTime
            });

            return deletedDomain;

        } catch (error) {
            databaseLogger.error('Failed to delete approved domain', {
                operation: 'DELETE',
                table: 'approved_domains',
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
     * Update domain status
     */
    async updateStatus(id, status) {
        return this.update(id, { status });
    }

    /**
     * Activate a domain
     */
    async activate(id) {
        return this.updateStatus(id, 'Active');
    }

    /**
     * Deactivate a domain
     */
    async deactivate(id) {
        return this.updateStatus(id, 'Inactive');
    }

    /**
     * Get active domains
     */
    async getActive() {
        return this.getAll({ status: 'Active' });
    }

    /**
     * Get inactive domains
     */
    async getInactive() {
        return this.getAll({ status: 'Inactive' });
    }

    /**
     * Search domains by firm name (not available in current schema)
     */
    async searchByFirmName(firmName) {
        // Note: firm_name column doesn't exist in current schema
        return [];
    }

    /**
     * Search domains by domain name
     */
    async searchByDomainName(domainName) {
        return this.getAll({ domain_name: domainName });
    }

    /**
     * Get statistics for approved domains
     */
    async getStatistics() {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT 
                    status,
                    COUNT(*) as count
                FROM approved_domains 
                GROUP BY status
                ORDER BY status
            `;

            const result = await client.query(query);
            const statistics = result.rows;

            databaseLogger.info('Approved domain statistics retrieved', {
                operation: 'STATISTICS',
                table: 'approved_domains',
                duration: Date.now() - startTime
            });

            return statistics;

        } catch (error) {
            databaseLogger.error('Failed to get approved domain statistics', {
                operation: 'STATISTICS',
                table: 'approved_domains',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Bulk create approved domains
     */
    async bulkCreate(domainsData) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const createdDomains = [];

            for (const domainData of domainsData) {
                try {
                    const domain = await this.create(domainData);
                    createdDomains.push(domain);
                } catch (error) {
                    // Log error but continue with other domains
                    databaseLogger.warn('Failed to create domain in bulk operation', {
                        domain_name: domainData.domain_name,
                        error: error.message
                    });
                }
            }

            databaseLogger.info('Approved domains bulk created', {
                operation: 'BULK_CREATE',
                table: 'approved_domains',
                total_requested: domainsData.length,
                created_count: createdDomains.length,
                duration: Date.now() - startTime
            });

            return createdDomains;

        } catch (error) {
            databaseLogger.error('Failed to bulk create approved domains', {
                operation: 'BULK_CREATE',
                table: 'approved_domains',
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Validate domain format
     */
    validateDomainFormat(domainName) {
        // Basic domain validation
        const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
        return domainRegex.test(domainName);
    }

    /**
     * Normalize domain name
     */
    normalizeDomainName(domainName) {
        return domainName.toLowerCase().trim();
    }

    /**
     * Extract domain from email
     */
    extractDomainFromEmail(email) {
        const parts = email.split('@');
        return parts.length === 2 ? parts[1].toLowerCase() : null;
    }

    /**
     * Check if email domain is approved
     */
    async isEmailDomainApproved(email) {
        const domain = this.extractDomainFromEmail(email);
        if (!domain) {
            return false;
        }
        return this.isDomainApproved(domain);
    }
}

module.exports = ApprovedDomain;
