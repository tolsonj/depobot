/**
 * Permissions Validation Service for DepoBot Framework
 * Validates user permissions and access rights for deposition operations
 */

const { Client } = require('pg');
const { logger, databaseLogger } = require('../config/logging-config');
const ApprovedDomain = require('../models/ApprovedDomain');
const DepositionRequest = require('../models/DepositionRequest');
const Participant = require('../models/Participant');
const SchedulingLedger = require('../models/SchedulingLedger');

class PermissionsValidationService {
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

        this.approvedDomainModel = new ApprovedDomain();
        this.depositionRequestModel = new DepositionRequest();
        this.participantModel = new Participant();
        this.schedulingLedgerModel = new SchedulingLedger();

        // Permission levels
        this.permissionLevels = {
            NONE: 0,
            READ: 1,
            PARTICIPATE: 2,
            INITIATE: 3,
            ADMIN: 4
        };

        // User roles and their default permissions
        this.rolePermissions = {
            'attorney': this.permissionLevels.INITIATE,
            'paralegal': this.permissionLevels.PARTICIPATE,
            'court_reporter': this.permissionLevels.PARTICIPATE,
            'videographer': this.permissionLevels.PARTICIPATE,
            'interpreter': this.permissionLevels.PARTICIPATE,
            'witness': this.permissionLevels.READ,
            'admin': this.permissionLevels.ADMIN,
            'system': this.permissionLevels.ADMIN
        };

        // Actions and required permission levels
        this.actionPermissions = {
            'view_deposition': this.permissionLevels.READ,
            'participate_in_deposition': this.permissionLevels.PARTICIPATE,
            'respond_to_scheduling': this.permissionLevels.PARTICIPATE,
            'initiate_deposition': this.permissionLevels.INITIATE,
            'modify_deposition': this.permissionLevels.INITIATE,
            'cancel_deposition': this.permissionLevels.INITIATE,
            'add_participants': this.permissionLevels.INITIATE,
            'remove_participants': this.permissionLevels.INITIATE,
            'view_all_depositions': this.permissionLevels.ADMIN,
            'manage_approved_domains': this.permissionLevels.ADMIN,
            'view_system_logs': this.permissionLevels.ADMIN
        };
    }

    /**
     * Extract domain from email address
     */
    extractDomain(email) {
        if (!email || typeof email !== 'string') {
            return null;
        }
        const parts = email.split('@');
        return parts.length === 2 ? parts[1].toLowerCase() : null;
    }

    /**
     * Validate if a domain is approved
     */
    async validateDomain(domain) {
        const startTime = Date.now();

        try {
            logger.info('Validating domain', { domain });

            const approvedDomain = await this.approvedDomainModel.getByDomain(domain);
            const isValid = approvedDomain && approvedDomain.status === 'Active';

            logger.info('Domain validation result', {
                domain,
                is_valid: isValid,
                duration: Date.now() - startTime
            });

            return {
                isValid,
                domain,
                approvedDomain: isValid ? approvedDomain : null,
                reason: isValid ? 'Domain is approved and active' : 'Domain not found or inactive'
            };

        } catch (error) {
            logger.error('Failed to validate domain', {
                domain,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Validate user permissions for a specific action
     */
    async validateUserPermissions(email, action, context = {}) {
        const startTime = Date.now();

        try {
            logger.info('Validating user permissions', {
                email,
                action,
                context
            });

            // Extract domain from email
            const domain = this.extractDomain(email);
            if (!domain) {
                return {
                    isValid: false,
                    reason: 'Invalid email format',
                    permissionLevel: this.permissionLevels.NONE
                };
            }

            // Validate domain
            const domainValidation = await this.validateDomain(domain);
            if (!domainValidation.isValid) {
                return {
                    isValid: false,
                    reason: `Domain not approved: ${domainValidation.reason}`,
                    permissionLevel: this.permissionLevels.NONE,
                    domain
                };
            }

            // Get user role and permissions
            const userRole = await this.getUserRole(email, context);
            const userPermissionLevel = this.rolePermissions[userRole] || this.permissionLevels.NONE;
            const requiredPermissionLevel = this.actionPermissions[action] || this.permissionLevels.ADMIN;

            // Check if user has sufficient permissions
            const hasPermission = userPermissionLevel >= requiredPermissionLevel;

            // Additional context-specific validations
            const contextValidation = await this.validateContextSpecificPermissions(
                email,
                action,
                context,
                userRole
            );

            const isValid = hasPermission && contextValidation.isValid;

            const result = {
                isValid,
                reason: isValid ? 'Permission granted' : (contextValidation.reason || 'Insufficient permissions'),
                permissionLevel: userPermissionLevel,
                requiredLevel: requiredPermissionLevel,
                userRole,
                domain,
                contextValidation
            };

            // Log permission check
            await this.logPermissionCheck(email, action, context, result);

            logger.info('User permissions validated', {
                email,
                action,
                is_valid: isValid,
                user_role: userRole,
                permission_level: userPermissionLevel,
                required_level: requiredPermissionLevel,
                duration: Date.now() - startTime
            });

            return result;

        } catch (error) {
            logger.error('Failed to validate user permissions', {
                email,
                action,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Get user role based on email and context
     */
    async getUserRole(email, context = {}) {
        try {
            // If role is explicitly provided in context, use it
            if (context.role && this.rolePermissions.hasOwnProperty(context.role)) {
                return context.role;
            }

            // If deposition_id is provided, check if user is a participant
            if (context.deposition_id) {
                const participants = await this.participantModel.getByDepositionId(context.deposition_id);
                const participant = participants.find(p => p.email.toLowerCase() === email.toLowerCase());

                if (participant && participant.role) {
                    return participant.role;
                }
            }

            // Check if user is in any deposition as a participant
            const userParticipations = await this.participantModel.searchByEmail(email);
            if (userParticipations.length > 0) {
                // Return the most common role or the highest permission role
                const roleCounts = {};
                userParticipations.forEach(p => {
                    roleCounts[p.role] = (roleCounts[p.role] || 0) + 1;
                });

                // Find role with highest permission level
                let highestRole = 'witness';
                let highestLevel = this.permissionLevels.NONE;

                Object.keys(roleCounts).forEach(role => {
                    const level = this.rolePermissions[role] || this.permissionLevels.NONE;
                    if (level > highestLevel) {
                        highestLevel = level;
                        highestRole = role;
                    }
                });

                return highestRole;
            }

            // Default role for approved domain users
            return 'attorney'; // Assume attorney role for approved domain users

        } catch (error) {
            logger.error('Failed to get user role', {
                email,
                context,
                error: error.message
            });
            return 'witness'; // Default to lowest permission role
        }
    }

    /**
     * Validate context-specific permissions
     */
    async validateContextSpecificPermissions(email, action, context, userRole) {
        try {
            // Deposition-specific validations
            if (context.deposition_id) {
                const deposition = await this.depositionRequestModel.getById(context.deposition_id);

                if (!deposition) {
                    return {
                        isValid: false,
                        reason: 'Deposition not found'
                    };
                }

                // Check if deposition is in a state that allows the action
                if (action === 'modify_deposition' && deposition.status === 'completed') {
                    return {
                        isValid: false,
                        reason: 'Cannot modify completed deposition'
                    };
                }

                // Check if user is the initiator for certain actions
                if (['modify_deposition', 'cancel_deposition'].includes(action)) {
                    if (deposition.initiating_email.toLowerCase() !== email.toLowerCase() && userRole !== 'admin') {
                        return {
                            isValid: false,
                            reason: 'Only the initiating attorney or admin can perform this action'
                        };
                    }
                }

                // Check if user is a participant for participation actions
                if (['participate_in_deposition', 'respond_to_scheduling'].includes(action)) {
                    const participants = await this.participantModel.getByDepositionId(context.deposition_id);
                    const isParticipant = participants.some(p => p.email.toLowerCase() === email.toLowerCase());

                    if (!isParticipant) {
                        return {
                            isValid: false,
                            reason: 'User is not a participant in this deposition'
                        };
                    }
                }
            }

            // Domain-specific validations
            if (context.target_domain) {
                const userDomain = this.extractDomain(email);

                // Users can only manage their own domain unless they're admin
                if (action === 'manage_approved_domains' && userRole !== 'admin') {
                    if (userDomain !== context.target_domain) {
                        return {
                            isValid: false,
                            reason: 'Can only manage own domain'
                        };
                    }
                }
            }

            return {
                isValid: true,
                reason: 'Context validation passed'
            };

        } catch (error) {
            logger.error('Failed to validate context-specific permissions', {
                email,
                action,
                context,
                error: error.message
            });
            return {
                isValid: false,
                reason: 'Context validation failed'
            };
        }
    }

    /**
     * Log permission check for audit purposes
     */
    async logPermissionCheck(email, action, context, result) {
        try {
            await this.schedulingLedgerModel.logSystemEvent(
                'permission_check',
                email,
                this.extractDomain(email),
                {
                    action,
                    context,
                    result: {
                        isValid: result.isValid,
                        reason: result.reason,
                        permissionLevel: result.permissionLevel,
                        userRole: result.userRole
                    }
                }
            );
        } catch (error) {
            logger.error('Failed to log permission check', {
                email,
                action,
                error: error.message
            });
            // Don't throw error for logging failures
        }
    }

    /**
     * Check if user can initiate depositions
     */
    async canInitiateDeposition(email) {
        return this.validateUserPermissions(email, 'initiate_deposition');
    }

    /**
     * Check if user can participate in a specific deposition
     */
    async canParticipateInDeposition(email, depositionId) {
        return this.validateUserPermissions(email, 'participate_in_deposition', {
            deposition_id: depositionId
        });
    }

    /**
     * Check if user can modify a specific deposition
     */
    async canModifyDeposition(email, depositionId) {
        return this.validateUserPermissions(email, 'modify_deposition', {
            deposition_id: depositionId
        });
    }

    /**
     * Check if user can view system logs
     */
    async canViewSystemLogs(email) {
        return this.validateUserPermissions(email, 'view_system_logs');
    }

    /**
     * Get user's effective permissions summary
     */
    async getUserPermissionsSummary(email, depositionId = null) {
        const startTime = Date.now();

        try {
            const domain = this.extractDomain(email);
            const domainValidation = await this.validateDomain(domain);

            if (!domainValidation.isValid) {
                return {
                    email,
                    domain,
                    isValidUser: false,
                    reason: domainValidation.reason,
                    permissions: {}
                };
            }

            const context = depositionId ? { deposition_id: depositionId } : {};
            const userRole = await this.getUserRole(email, context);
            const permissionLevel = this.rolePermissions[userRole] || this.permissionLevels.NONE;

            // Check all available actions
            const permissions = {};
            for (const [action, requiredLevel] of Object.entries(this.actionPermissions)) {
                const hasPermission = permissionLevel >= requiredLevel;

                // For context-specific actions, do additional validation
                let contextValid = true;
                if (depositionId && ['participate_in_deposition', 'modify_deposition', 'cancel_deposition'].includes(action)) {
                    const contextValidation = await this.validateContextSpecificPermissions(
                        email, action, context, userRole
                    );
                    contextValid = contextValidation.isValid;
                }

                permissions[action] = hasPermission && contextValid;
            }

            const summary = {
                email,
                domain,
                isValidUser: true,
                userRole,
                permissionLevel,
                permissions,
                depositionContext: depositionId ? {
                    deposition_id: depositionId,
                    contextValidated: true
                } : null
            };

            logger.info('User permissions summary generated', {
                email,
                user_role: userRole,
                permission_level: permissionLevel,
                deposition_id: depositionId,
                duration: Date.now() - startTime
            });

            return summary;

        } catch (error) {
            logger.error('Failed to get user permissions summary', {
                email,
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Validate bulk permissions for multiple users
     */
    async validateBulkPermissions(emailList, action, context = {}) {
        const startTime = Date.now();

        try {
            logger.info('Validating bulk permissions', {
                email_count: emailList.length,
                action,
                context
            });

            const results = [];

            for (const email of emailList) {
                try {
                    const validation = await this.validateUserPermissions(email, action, context);
                    results.push({
                        email,
                        ...validation
                    });
                } catch (error) {
                    results.push({
                        email,
                        isValid: false,
                        reason: `Validation error: ${error.message}`,
                        error: error.message
                    });
                }
            }

            const summary = {
                total: results.length,
                valid: results.filter(r => r.isValid).length,
                invalid: results.filter(r => !r.isValid).length,
                results
            };

            logger.info('Bulk permissions validated', {
                ...summary,
                action,
                duration: Date.now() - startTime
            });

            return summary;

        } catch (error) {
            logger.error('Failed to validate bulk permissions', {
                email_count: emailList.length,
                action,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }
}

module.exports = PermissionsValidationService;
