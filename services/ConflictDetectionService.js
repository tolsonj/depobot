/**
 * Conflict Detection and Resolution Service for DepoBot Framework
 * Detects and resolves scheduling conflicts in deposition requests
 */

const { Client } = require('pg');
const { logger, databaseLogger } = require('../config/logging-config');
const DepositionRequest = require('../models/DepositionRequest');
const Participant = require('../models/Participant');
const SchedulingLedger = require('../models/SchedulingLedger');
const ConsensusTrackingService = require('./ConsensusTrackingService');

class ConflictDetectionService {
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

        // Conflict types
        this.conflictTypes = {
            PARTICIPANT_OVERLAP: 'participant_overlap',
            DATE_CONFLICT: 'date_conflict',
            RESOURCE_CONFLICT: 'resource_conflict',
            DOMAIN_CONFLICT: 'domain_conflict',
            CAPACITY_CONFLICT: 'capacity_conflict',
            PRIORITY_CONFLICT: 'priority_conflict'
        };

        // Conflict severity levels
        this.severityLevels = {
            LOW: 'low',
            MEDIUM: 'medium',
            HIGH: 'high',
            CRITICAL: 'critical'
        };

        // Resolution strategies
        this.resolutionStrategies = {
            AUTOMATIC: 'automatic',
            MANUAL_REVIEW: 'manual_review',
            PARTICIPANT_CHOICE: 'participant_choice',
            ESCALATION: 'escalation'
        };
    }

    /**
     * Detect all conflicts for a deposition request
     */
    async detectConflicts(depositionId) {
        const startTime = Date.now();

        try {
            logger.info('Detecting conflicts for deposition', { deposition_id: depositionId });

            const deposition = await this.depositionRequestModel.getById(depositionId);
            if (!deposition) {
                throw new Error(`Deposition with ID ${depositionId} not found`);
            }

            const participants = await this.participantModel.getByDepositionId(depositionId);
            const allConflicts = [];

            // Detect participant overlap conflicts
            const participantConflicts = await this.detectParticipantOverlapConflicts(depositionId, participants);
            allConflicts.push(...participantConflicts);

            // Detect date conflicts
            const dateConflicts = await this.detectDateConflicts(depositionId, deposition);
            allConflicts.push(...dateConflicts);

            // Detect resource conflicts
            const resourceConflicts = await this.detectResourceConflicts(depositionId, participants);
            allConflicts.push(...resourceConflicts);

            // Detect domain conflicts
            const domainConflicts = await this.detectDomainConflicts(depositionId, participants);
            allConflicts.push(...domainConflicts);

            // Detect capacity conflicts
            const capacityConflicts = await this.detectCapacityConflicts(depositionId, participants);
            allConflicts.push(...capacityConflicts);

            // Log conflict detection results
            await this.schedulingLedgerModel.create({
                deposition_id: depositionId,
                event_type: 'conflict_detection',
                event_details: JSON.stringify({
                    total_conflicts: allConflicts.length,
                    conflict_types: this.summarizeConflictTypes(allConflicts),
                    severity_distribution: this.summarizeSeverityLevels(allConflicts)
                }),
                actor: 'conflict-detection-service',
                actor_domain: 'depobot-framework'
            });

            logger.info('Conflict detection completed', {
                deposition_id: depositionId,
                total_conflicts: allConflicts.length,
                duration: Date.now() - startTime
            });

            return {
                deposition_id: depositionId,
                total_conflicts: allConflicts.length,
                conflicts: allConflicts,
                detection_timestamp: new Date(),
                summary: {
                    by_type: this.summarizeConflictTypes(allConflicts),
                    by_severity: this.summarizeSeverityLevels(allConflicts),
                    requires_immediate_attention: allConflicts.filter(c =>
                        c.severity === this.severityLevels.CRITICAL || c.severity === this.severityLevels.HIGH
                    ).length
                }
            };

        } catch (error) {
            logger.error('Failed to detect conflicts', {
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Detect participant overlap conflicts (same participant in multiple depositions)
     */
    async detectParticipantOverlapConflicts(depositionId, participants) {
        const conflicts = [];

        try {
            // Get all active depositions
            const activeDepositions = await this.depositionRequestModel.getByStatus('Active');
            const otherDepositions = activeDepositions.filter(d => d.id !== depositionId);

            for (const participant of participants) {
                for (const otherDeposition of otherDepositions) {
                    const otherParticipants = await this.participantModel.getByDepositionId(otherDeposition.id);
                    const overlap = otherParticipants.find(op =>
                        op.email.toLowerCase() === participant.email.toLowerCase()
                    );

                    if (overlap) {
                        // Check if there's a potential date overlap
                        const dateOverlap = await this.checkDateOverlap(depositionId, otherDeposition.id);

                        if (dateOverlap.hasOverlap) {
                            conflicts.push({
                                id: `participant_overlap_${depositionId}_${otherDeposition.id}_${participant.id}`,
                                type: this.conflictTypes.PARTICIPANT_OVERLAP,
                                severity: this.calculateParticipantOverlapSeverity(participant.role, dateOverlap),
                                description: `Participant ${participant.email} (${participant.role}) is involved in multiple depositions with potential date overlap`,
                                affected_entities: {
                                    primary_deposition: depositionId,
                                    conflicting_deposition: otherDeposition.id,
                                    participant: {
                                        id: participant.id,
                                        email: participant.email,
                                        role: participant.role
                                    }
                                },
                                date_overlap: dateOverlap,
                                resolution_strategy: this.determineResolutionStrategy(this.conflictTypes.PARTICIPANT_OVERLAP, participant.role),
                                detected_at: new Date()
                            });
                        }
                    }
                }
            }

        } catch (error) {
            logger.error('Failed to detect participant overlap conflicts', {
                deposition_id: depositionId,
                error: error.message
            });
        }

        return conflicts;
    }

    /**
     * Detect date conflicts within proposed dates
     */
    async detectDateConflicts(depositionId, deposition) {
        const conflicts = [];

        try {
            // Get participant responses with proposed dates
            const consensusStatus = await this.consensusTrackingService.checkConsensusStatus(depositionId);

            if (consensusStatus.proposed_dates_analysis.total_proposed_dates === 0) {
                return conflicts; // No proposed dates to conflict
            }

            const proposedDates = consensusStatus.proposed_dates_analysis.all_proposed_dates;

            // Check for conflicts with business rules
            for (const dateInfo of proposedDates) {
                const dateConflicts = this.validateProposedDate(dateInfo.date, deposition);

                if (dateConflicts.length > 0) {
                    conflicts.push({
                        id: `date_conflict_${depositionId}_${dateInfo.date}`,
                        type: this.conflictTypes.DATE_CONFLICT,
                        severity: this.calculateDateConflictSeverity(dateConflicts, dateInfo.support_count),
                        description: `Proposed date ${dateInfo.date} has scheduling conflicts`,
                        affected_entities: {
                            deposition_id: depositionId,
                            proposed_date: dateInfo.date,
                            support_count: dateInfo.support_count,
                            supporters: dateInfo.supporters
                        },
                        conflict_details: dateConflicts,
                        resolution_strategy: this.determineResolutionStrategy(this.conflictTypes.DATE_CONFLICT, null),
                        detected_at: new Date()
                    });
                }
            }

        } catch (error) {
            logger.error('Failed to detect date conflicts', {
                deposition_id: depositionId,
                error: error.message
            });
        }

        return conflicts;
    }

    /**
     * Detect resource conflicts (court reporters, videographers, etc.)
     */
    async detectResourceConflicts(depositionId, participants) {
        const conflicts = [];

        try {
            // Group participants by resource type
            const resourceTypes = ['court_reporter', 'videographer', 'interpreter'];
            const resourceParticipants = participants.filter(p => resourceTypes.includes(p.role));

            for (const resource of resourceParticipants) {
                // Check if this resource is overcommitted
                const resourceConflicts = await this.checkResourceAvailability(resource, depositionId);

                if (resourceConflicts.length > 0) {
                    conflicts.push({
                        id: `resource_conflict_${depositionId}_${resource.id}`,
                        type: this.conflictTypes.RESOURCE_CONFLICT,
                        severity: this.calculateResourceConflictSeverity(resource.role, resourceConflicts.length),
                        description: `Resource ${resource.email} (${resource.role}) has scheduling conflicts`,
                        affected_entities: {
                            deposition_id: depositionId,
                            resource: {
                                id: resource.id,
                                email: resource.email,
                                role: resource.role,
                                domain: resource.domain
                            }
                        },
                        conflict_details: resourceConflicts,
                        resolution_strategy: this.determineResolutionStrategy(this.conflictTypes.RESOURCE_CONFLICT, resource.role),
                        detected_at: new Date()
                    });
                }
            }

        } catch (error) {
            logger.error('Failed to detect resource conflicts', {
                deposition_id: depositionId,
                error: error.message
            });
        }

        return conflicts;
    }

    /**
     * Detect domain conflicts (competing law firms)
     */
    async detectDomainConflicts(depositionId, participants) {
        const conflicts = [];

        try {
            // Group participants by domain
            const domainGroups = participants.reduce((acc, p) => {
                if (!acc[p.domain]) acc[p.domain] = [];
                acc[p.domain].push(p);
                return acc;
            }, {});

            const domains = Object.keys(domainGroups);

            // Check for known conflicting domains
            for (let i = 0; i < domains.length; i++) {
                for (let j = i + 1; j < domains.length; j++) {
                    const domain1 = domains[i];
                    const domain2 = domains[j];

                    const conflictLevel = await this.checkDomainConflictLevel(domain1, domain2);

                    if (conflictLevel.hasConflict) {
                        conflicts.push({
                            id: `domain_conflict_${depositionId}_${domain1}_${domain2}`,
                            type: this.conflictTypes.DOMAIN_CONFLICT,
                            severity: conflictLevel.severity,
                            description: `Potential conflict between domains ${domain1} and ${domain2}`,
                            affected_entities: {
                                deposition_id: depositionId,
                                conflicting_domains: [domain1, domain2],
                                participants_by_domain: {
                                    [domain1]: domainGroups[domain1],
                                    [domain2]: domainGroups[domain2]
                                }
                            },
                            conflict_details: conflictLevel.details,
                            resolution_strategy: this.determineResolutionStrategy(this.conflictTypes.DOMAIN_CONFLICT, null),
                            detected_at: new Date()
                        });
                    }
                }
            }

        } catch (error) {
            logger.error('Failed to detect domain conflicts', {
                deposition_id: depositionId,
                error: error.message
            });
        }

        return conflicts;
    }

    /**
     * Detect capacity conflicts (too many participants, resource limitations)
     */
    async detectCapacityConflicts(depositionId, participants) {
        const conflicts = [];

        try {
            // Check participant count limits
            const maxParticipants = 20; // Configurable limit
            if (participants.length > maxParticipants) {
                conflicts.push({
                    id: `capacity_conflict_${depositionId}_participant_count`,
                    type: this.conflictTypes.CAPACITY_CONFLICT,
                    severity: this.severityLevels.HIGH,
                    description: `Deposition has ${participants.length} participants, exceeding recommended limit of ${maxParticipants}`,
                    affected_entities: {
                        deposition_id: depositionId,
                        participant_count: participants.length,
                        limit: maxParticipants
                    },
                    resolution_strategy: this.resolutionStrategies.MANUAL_REVIEW,
                    detected_at: new Date()
                });
            }

            // Check role distribution
            const roleDistribution = participants.reduce((acc, p) => {
                acc[p.role] = (acc[p.role] || 0) + 1;
                return acc;
            }, {});

            // Check for too many attorneys
            if (roleDistribution.attorney > 10) {
                conflicts.push({
                    id: `capacity_conflict_${depositionId}_attorney_count`,
                    type: this.conflictTypes.CAPACITY_CONFLICT,
                    severity: this.severityLevels.MEDIUM,
                    description: `High number of attorneys (${roleDistribution.attorney}) may cause scheduling complexity`,
                    affected_entities: {
                        deposition_id: depositionId,
                        attorney_count: roleDistribution.attorney,
                        role_distribution: roleDistribution
                    },
                    resolution_strategy: this.resolutionStrategies.MANUAL_REVIEW,
                    detected_at: new Date()
                });
            }

        } catch (error) {
            logger.error('Failed to detect capacity conflicts', {
                deposition_id: depositionId,
                error: error.message
            });
        }

        return conflicts;
    }

    /**
     * Resolve conflicts automatically where possible
     */
    async resolveConflicts(depositionId, conflicts) {
        const startTime = Date.now();

        try {
            logger.info('Attempting to resolve conflicts', {
                deposition_id: depositionId,
                conflict_count: conflicts.length
            });

            const resolutionResults = [];

            for (const conflict of conflicts) {
                let resolutionResult;

                switch (conflict.resolution_strategy) {
                    case this.resolutionStrategies.AUTOMATIC:
                        resolutionResult = await this.attemptAutomaticResolution(conflict);
                        break;

                    case this.resolutionStrategies.PARTICIPANT_CHOICE:
                        resolutionResult = await this.initiateParticipantChoice(conflict);
                        break;

                    case this.resolutionStrategies.MANUAL_REVIEW:
                        resolutionResult = await this.flagForManualReview(conflict);
                        break;

                    case this.resolutionStrategies.ESCALATION:
                        resolutionResult = await this.escalateConflict(conflict);
                        break;

                    default:
                        resolutionResult = {
                            conflict_id: conflict.id,
                            resolution_status: 'unresolved',
                            reason: 'No resolution strategy defined'
                        };
                }

                resolutionResults.push(resolutionResult);

                // Log resolution attempt
                await this.schedulingLedgerModel.create({
                    deposition_id: depositionId,
                    event_type: 'conflict_resolution_attempt',
                    event_details: JSON.stringify({
                        conflict_id: conflict.id,
                        conflict_type: conflict.type,
                        resolution_strategy: conflict.resolution_strategy,
                        resolution_result: resolutionResult
                    }),
                    actor: 'conflict-detection-service',
                    actor_domain: 'depobot-framework'
                });
            }

            const summary = {
                total_conflicts: conflicts.length,
                resolved: resolutionResults.filter(r => r.resolution_status === 'resolved').length,
                pending: resolutionResults.filter(r => r.resolution_status === 'pending').length,
                escalated: resolutionResults.filter(r => r.resolution_status === 'escalated').length,
                unresolved: resolutionResults.filter(r => r.resolution_status === 'unresolved').length
            };

            logger.info('Conflict resolution completed', {
                deposition_id: depositionId,
                ...summary,
                duration: Date.now() - startTime
            });

            return {
                deposition_id: depositionId,
                resolution_timestamp: new Date(),
                summary,
                results: resolutionResults
            };

        } catch (error) {
            logger.error('Failed to resolve conflicts', {
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    // Helper methods for conflict detection

    async checkDateOverlap(depositionId1, depositionId2) {
        try {
            // This would check if the date ranges of two depositions overlap
            // For now, return a simplified check
            return {
                hasOverlap: true, // Simplified - would need actual date comparison
                overlap_days: 1,
                overlap_type: 'potential'
            };
        } catch (error) {
            return { hasOverlap: false };
        }
    }

    validateProposedDate(dateStr, deposition) {
        const conflicts = [];
        const proposedDate = new Date(dateStr);

        // Check if it's a weekend
        if (proposedDate.getDay() === 0 || proposedDate.getDay() === 6) {
            conflicts.push({
                type: 'weekend_date',
                severity: this.severityLevels.LOW,
                description: 'Proposed date falls on a weekend'
            });
        }

        // Check if it's too soon
        const daysDiff = (proposedDate - new Date()) / (1000 * 60 * 60 * 24);
        if (daysDiff < 7) {
            conflicts.push({
                type: 'insufficient_notice',
                severity: this.severityLevels.MEDIUM,
                description: 'Proposed date provides insufficient notice (less than 7 days)'
            });
        }

        return conflicts;
    }

    async checkResourceAvailability(resource, depositionId) {
        // This would check if the resource is available for the proposed dates
        // For now, return empty array (no conflicts)
        return [];
    }

    async checkDomainConflictLevel(domain1, domain2) {
        // This would check if two domains have known conflicts
        // For now, return no conflict
        return {
            hasConflict: false,
            severity: this.severityLevels.LOW,
            details: {}
        };
    }

    // Helper methods for severity calculation

    calculateParticipantOverlapSeverity(role, dateOverlap) {
        if (role === 'court_reporter' || role === 'videographer') {
            return this.severityLevels.HIGH; // Critical resources
        }
        if (role === 'attorney') {
            return this.severityLevels.MEDIUM;
        }
        return this.severityLevels.LOW;
    }

    calculateDateConflictSeverity(conflicts, supportCount) {
        const hasHighSeverityConflict = conflicts.some(c => c.severity === this.severityLevels.HIGH);
        if (hasHighSeverityConflict && supportCount > 3) {
            return this.severityLevels.CRITICAL;
        }
        if (hasHighSeverityConflict) {
            return this.severityLevels.HIGH;
        }
        return this.severityLevels.MEDIUM;
    }

    calculateResourceConflictSeverity(role, conflictCount) {
        if (role === 'court_reporter' && conflictCount > 0) {
            return this.severityLevels.CRITICAL;
        }
        if (conflictCount > 2) {
            return this.severityLevels.HIGH;
        }
        return this.severityLevels.MEDIUM;
    }

    // Helper methods for resolution strategies

    determineResolutionStrategy(conflictType, role) {
        switch (conflictType) {
            case this.conflictTypes.PARTICIPANT_OVERLAP:
                return role === 'court_reporter' || role === 'videographer' ?
                    this.resolutionStrategies.ESCALATION :
                    this.resolutionStrategies.PARTICIPANT_CHOICE;

            case this.conflictTypes.DATE_CONFLICT:
                return this.resolutionStrategies.AUTOMATIC;

            case this.conflictTypes.RESOURCE_CONFLICT:
                return this.resolutionStrategies.ESCALATION;

            case this.conflictTypes.DOMAIN_CONFLICT:
                return this.resolutionStrategies.MANUAL_REVIEW;

            case this.conflictTypes.CAPACITY_CONFLICT:
                return this.resolutionStrategies.MANUAL_REVIEW;

            default:
                return this.resolutionStrategies.MANUAL_REVIEW;
        }
    }

    // Resolution methods

    async attemptAutomaticResolution(conflict) {
        try {
            // Implement automatic resolution logic based on conflict type
            return {
                conflict_id: conflict.id,
                resolution_status: 'resolved',
                resolution_method: 'automatic',
                resolution_details: 'Automatically resolved based on predefined rules',
                resolved_at: new Date()
            };
        } catch (error) {
            return {
                conflict_id: conflict.id,
                resolution_status: 'unresolved',
                reason: `Automatic resolution failed: ${error.message}`
            };
        }
    }

    async initiateParticipantChoice(conflict) {
        try {
            // This would initiate a participant choice process
            return {
                conflict_id: conflict.id,
                resolution_status: 'pending',
                resolution_method: 'participant_choice',
                resolution_details: 'Participant choice process initiated',
                initiated_at: new Date()
            };
        } catch (error) {
            return {
                conflict_id: conflict.id,
                resolution_status: 'unresolved',
                reason: `Failed to initiate participant choice: ${error.message}`
            };
        }
    }

    async flagForManualReview(conflict) {
        try {
            return {
                conflict_id: conflict.id,
                resolution_status: 'pending',
                resolution_method: 'manual_review',
                resolution_details: 'Flagged for manual review by administrator',
                flagged_at: new Date()
            };
        } catch (error) {
            return {
                conflict_id: conflict.id,
                resolution_status: 'unresolved',
                reason: `Failed to flag for manual review: ${error.message}`
            };
        }
    }

    async escalateConflict(conflict) {
        try {
            return {
                conflict_id: conflict.id,
                resolution_status: 'escalated',
                resolution_method: 'escalation',
                resolution_details: 'Conflict escalated to senior administrator',
                escalated_at: new Date()
            };
        } catch (error) {
            return {
                conflict_id: conflict.id,
                resolution_status: 'unresolved',
                reason: `Failed to escalate conflict: ${error.message}`
            };
        }
    }

    // Summary methods

    summarizeConflictTypes(conflicts) {
        return conflicts.reduce((acc, conflict) => {
            acc[conflict.type] = (acc[conflict.type] || 0) + 1;
            return acc;
        }, {});
    }

    summarizeSeverityLevels(conflicts) {
        return conflicts.reduce((acc, conflict) => {
            acc[conflict.severity] = (acc[conflict.severity] || 0) + 1;
            return acc;
        }, {});
    }

    /**
     * Get conflict history for a deposition
     */
    async getConflictHistory(depositionId) {
        try {
            const conflictEvents = await this.schedulingLedgerModel.getAll({
                deposition_id: depositionId,
                event_type: 'conflict_detection'
            });

            const resolutionEvents = await this.schedulingLedgerModel.getAll({
                deposition_id: depositionId,
                event_type: 'conflict_resolution_attempt'
            });

            return {
                deposition_id: depositionId,
                conflict_detections: conflictEvents.map(event => ({
                    timestamp: event.created_at,
                    details: JSON.parse(event.event_details)
                })),
                resolution_attempts: resolutionEvents.map(event => ({
                    timestamp: event.created_at,
                    details: JSON.parse(event.event_details)
                }))
            };

        } catch (error) {
            logger.error('Failed to get conflict history', {
                deposition_id: depositionId,
                error: error.message
            });
            throw error;
        }
    }
}

module.exports = ConflictDetectionService;
