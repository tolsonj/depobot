/**
 * Consensus Tracking Service for DepoBot Framework
 * Tracks agreement status across all participants for deposition scheduling
 */

const { Client } = require('pg');
const { logger, databaseLogger } = require('../config/logging-config');
const DepositionRequest = require('../models/DepositionRequest');
const Participant = require('../models/Participant');
const SchedulingLedger = require('../models/SchedulingLedger');

class ConsensusTrackingService {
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

        // Consensus thresholds
        this.consensusThresholds = {
            UNANIMOUS: 1.0,      // 100% agreement required
            MAJORITY: 0.6,       // 60% agreement required
            SIMPLE_MAJORITY: 0.51 // 51% agreement required
        };

        // Response types
        this.responseTypes = {
            ACCEPT: 'accept',
            REJECT: 'reject',
            COUNTER_PROPOSE: 'counter_propose',
            PENDING: 'pending',
            NO_RESPONSE: 'no_response'
        };
    }

    /**
     * Check consensus status for a deposition request
     */
    async checkConsensusStatus(depositionId, consensusType = 'MAJORITY') {
        const startTime = Date.now();

        try {
            logger.info('Checking consensus status', {
                deposition_id: depositionId,
                consensus_type: consensusType
            });

            // Get all participants for this deposition
            const participants = await this.participantModel.getByDepositionId(depositionId);

            if (participants.length === 0) {
                logger.warn('No participants found for deposition', { deposition_id: depositionId });
                return {
                    status: 'no_participants',
                    consensus_reached: false,
                    total_participants: 0,
                    responses: {},
                    missing_responses: [],
                    consensus_details: null
                };
            }

            // Get all responses for these participants
            const responses = await this.getParticipantResponses(participants.map(p => p.id));

            // Analyze consensus
            const consensusAnalysis = this.analyzeConsensus(
                participants,
                responses,
                consensusType
            );

            // Log the consensus check
            await this.schedulingLedgerModel.create({
                deposition_id: depositionId,
                event_type: 'consensus_check',
                event_details: JSON.stringify({
                    consensus_type: consensusType,
                    consensus_reached: consensusAnalysis.consensus_reached,
                    agreement_percentage: consensusAnalysis.agreement_percentage,
                    total_participants: consensusAnalysis.total_participants,
                    response_summary: consensusAnalysis.response_summary
                }),
                actor: 'consensus-tracking-service',
                actor_domain: 'depobot-framework'
            });

            logger.info('Consensus status checked', {
                deposition_id: depositionId,
                consensus_reached: consensusAnalysis.consensus_reached,
                agreement_percentage: consensusAnalysis.agreement_percentage,
                duration: Date.now() - startTime
            });

            return consensusAnalysis;

        } catch (error) {
            logger.error('Failed to check consensus status', {
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Get participant responses from the database
     */
    async getParticipantResponses(participantIds) {
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            const query = `
                SELECT 
                    pr.*,
                    p.email,
                    p.domain,
                    p.role
                FROM participant_responses pr
                JOIN participants p ON pr.participant_id = p.id
                WHERE pr.participant_id = ANY($1)
                ORDER BY pr.created_at DESC
            `;

            const result = await client.query(query, [participantIds]);
            return result.rows;

        } catch (error) {
            databaseLogger.error('Failed to get participant responses', {
                participant_ids: participantIds,
                error: error.message
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Analyze consensus based on participant responses
     */
    analyzeConsensus(participants, responses, consensusType) {
        const totalParticipants = participants.length;
        const threshold = this.consensusThresholds[consensusType] || this.consensusThresholds.MAJORITY;

        // Group responses by participant (get latest response for each)
        const latestResponses = new Map();

        responses.forEach(response => {
            const participantId = response.participant_id;
            if (!latestResponses.has(participantId) ||
                new Date(response.created_at) > new Date(latestResponses.get(participantId).created_at)) {
                latestResponses.set(participantId, response);
            }
        });

        // Count response types
        const responseCounts = {
            [this.responseTypes.ACCEPT]: 0,
            [this.responseTypes.REJECT]: 0,
            [this.responseTypes.COUNTER_PROPOSE]: 0,
            [this.responseTypes.PENDING]: 0,
            [this.responseTypes.NO_RESPONSE]: 0
        };

        const participantStatus = [];
        const missingResponses = [];

        participants.forEach(participant => {
            const response = latestResponses.get(participant.id);

            if (response) {
                responseCounts[response.response_type]++;
                participantStatus.push({
                    participant_id: participant.id,
                    email: participant.email,
                    domain: participant.domain,
                    role: participant.role,
                    response_type: response.response_type,
                    response_date: response.created_at,
                    proposed_dates: response.proposed_dates
                });
            } else {
                responseCounts[this.responseTypes.NO_RESPONSE]++;
                missingResponses.push({
                    participant_id: participant.id,
                    email: participant.email,
                    domain: participant.domain,
                    role: participant.role
                });
            }
        });

        // Calculate agreement percentage (accepts / total participants)
        const agreementCount = responseCounts[this.responseTypes.ACCEPT];
        const agreementPercentage = totalParticipants > 0 ? agreementCount / totalParticipants : 0;

        // Determine if consensus is reached
        const consensusReached = agreementPercentage >= threshold;

        // Analyze proposed dates for counter-proposals
        const proposedDatesAnalysis = this.analyzeProposedDates(responses);

        return {
            status: consensusReached ? 'consensus_reached' : 'consensus_pending',
            consensus_reached: consensusReached,
            consensus_type: consensusType,
            threshold_required: threshold,
            agreement_percentage: agreementPercentage,
            total_participants: totalParticipants,
            response_summary: responseCounts,
            participant_status: participantStatus,
            missing_responses: missingResponses,
            proposed_dates_analysis: proposedDatesAnalysis,
            consensus_details: {
                accepts: responseCounts[this.responseTypes.ACCEPT],
                rejects: responseCounts[this.responseTypes.REJECT],
                counter_proposals: responseCounts[this.responseTypes.COUNTER_PROPOSE],
                pending: responseCounts[this.responseTypes.PENDING],
                no_response: responseCounts[this.responseTypes.NO_RESPONSE]
            }
        };
    }

    /**
     * Analyze proposed dates from counter-proposals
     */
    analyzeProposedDates(responses) {
        const dateProposals = new Map();
        const dateSupport = new Map();

        responses.forEach(response => {
            if (response.proposed_dates && Array.isArray(response.proposed_dates)) {
                response.proposed_dates.forEach(dateStr => {
                    if (!dateProposals.has(dateStr)) {
                        dateProposals.set(dateStr, []);
                        dateSupport.set(dateStr, 0);
                    }
                    dateProposals.get(dateStr).push({
                        participant_id: response.participant_id,
                        email: response.email,
                        role: response.role
                    });
                    dateSupport.set(dateStr, dateSupport.get(dateStr) + 1);
                });
            }
        });

        // Sort dates by support level
        const sortedDates = Array.from(dateSupport.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([date, supportCount]) => ({
                date,
                support_count: supportCount,
                supporters: dateProposals.get(date)
            }));

        return {
            total_proposed_dates: dateProposals.size,
            most_supported_dates: sortedDates.slice(0, 5), // Top 5 most supported dates
            all_proposed_dates: sortedDates
        };
    }

    /**
     * Record participant response
     */
    async recordParticipantResponse(participantId, responseType, responseText = null, proposedDates = null) {
        const startTime = Date.now();
        const client = new Client(this.dbConfig);

        try {
            await client.connect();

            // Validate response type
            if (!Object.values(this.responseTypes).includes(responseType)) {
                throw new Error(`Invalid response type: ${responseType}`);
            }

            const query = `
                INSERT INTO participant_responses (
                    participant_id, response_type, response_text, proposed_dates
                ) VALUES ($1, $2, $3, $4)
                RETURNING *
            `;

            const values = [
                participantId,
                responseType,
                responseText,
                proposedDates ? JSON.stringify(proposedDates) : null
            ];

            const result = await client.query(query, values);
            const response = result.rows[0];

            // Get participant info for logging
            const participant = await this.participantModel.getById(participantId);

            // Log the response in scheduling ledger
            await this.schedulingLedgerModel.logParticipantResponse(
                participant.deposition_id,
                participantId,
                responseType,
                participant.email,
                participant.domain,
                {
                    response_text: responseText,
                    proposed_dates: proposedDates
                }
            );

            logger.info('Participant response recorded', {
                participant_id: participantId,
                response_type: responseType,
                deposition_id: participant.deposition_id,
                duration: Date.now() - startTime
            });

            return response;

        } catch (error) {
            logger.error('Failed to record participant response', {
                participant_id: participantId,
                response_type: responseType,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        } finally {
            await client.end();
        }
    }

    /**
     * Get consensus history for a deposition
     */
    async getConsensusHistory(depositionId) {
        try {
            const consensusEvents = await this.schedulingLedgerModel.getAll({
                deposition_id: depositionId,
                event_type: 'consensus_check'
            });

            return consensusEvents.map(event => ({
                id: event.id,
                timestamp: event.created_at,
                details: JSON.parse(event.event_details),
                actor: event.actor
            }));

        } catch (error) {
            logger.error('Failed to get consensus history', {
                deposition_id: depositionId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Check if consensus was recently reached
     */
    async wasConsensusRecentlyReached(depositionId, withinMinutes = 5) {
        try {
            const recentEvents = await this.schedulingLedgerModel.getAll({
                deposition_id: depositionId,
                event_type: 'consensus_reached',
                start_date: new Date(Date.now() - withinMinutes * 60 * 1000)
            });

            return recentEvents.length > 0;

        } catch (error) {
            logger.error('Failed to check recent consensus', {
                deposition_id: depositionId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Mark consensus as reached and update deposition status
     */
    async markConsensusReached(depositionId, consensusDetails, actor = 'consensus-tracking-service', actorDomain = 'depobot-framework') {
        const startTime = Date.now();

        try {
            // Update deposition request status
            await this.depositionRequestModel.updateStatus(depositionId, 'consensus_reached');

            // Log consensus reached event
            await this.schedulingLedgerModel.logConsensusReached(
                depositionId,
                actor,
                actorDomain,
                consensusDetails
            );

            logger.info('Consensus marked as reached', {
                deposition_id: depositionId,
                consensus_type: consensusDetails.consensus_type,
                agreement_percentage: consensusDetails.agreement_percentage,
                duration: Date.now() - startTime
            });

            return true;

        } catch (error) {
            logger.error('Failed to mark consensus as reached', {
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Get pending consensus items (depositions waiting for responses)
     */
    async getPendingConsensusItems() {
        try {
            const activeDepositions = await this.depositionRequestModel.getByStatus('Active');
            const pendingItems = [];

            for (const deposition of activeDepositions) {
                const consensusStatus = await this.checkConsensusStatus(deposition.id);

                if (!consensusStatus.consensus_reached) {
                    pendingItems.push({
                        deposition_id: deposition.id,
                        case_name: deposition.case_name,
                        deponent_name: deposition.deponent_name,
                        consensus_status: consensusStatus,
                        created_at: deposition.created_at
                    });
                }
            }

            return pendingItems;

        } catch (error) {
            logger.error('Failed to get pending consensus items', {
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Generate consensus summary report
     */
    async generateConsensusSummaryReport(depositionId) {
        try {
            const deposition = await this.depositionRequestModel.getById(depositionId);
            if (!deposition) {
                throw new Error(`Deposition with ID ${depositionId} not found`);
            }

            const consensusStatus = await this.checkConsensusStatus(depositionId);
            const consensusHistory = await this.getConsensusHistory(depositionId);

            return {
                deposition_info: {
                    id: deposition.id,
                    case_name: deposition.case_name,
                    deponent_name: deposition.deponent_name,
                    status: deposition.status,
                    created_at: deposition.created_at
                },
                current_consensus_status: consensusStatus,
                consensus_history: consensusHistory,
                summary: {
                    total_participants: consensusStatus.total_participants,
                    responses_received: consensusStatus.total_participants - consensusStatus.missing_responses.length,
                    consensus_reached: consensusStatus.consensus_reached,
                    agreement_percentage: consensusStatus.agreement_percentage,
                    most_supported_alternative_date: consensusStatus.proposed_dates_analysis.most_supported_dates[0] || null
                }
            };

        } catch (error) {
            logger.error('Failed to generate consensus summary report', {
                deposition_id: depositionId,
                error: error.message
            });
            throw error;
        }
    }
}

module.exports = ConsensusTrackingService;
