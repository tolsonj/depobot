/**
 * Summary Email Generation Service for DepoBot Framework
 * Generates comprehensive status summaries and email content for deposition communications
 */

const { logger } = require('../config/logging-config');
const DepositionRequest = require('../models/DepositionRequest');
const Participant = require('../models/Participant');
const SchedulingLedger = require('../models/SchedulingLedger');
const ConsensusTrackingService = require('./ConsensusTrackingService');
const PermissionsValidationService = require('./PermissionsValidationService');

class SummaryEmailGenerationService {
    constructor() {
        this.depositionRequestModel = new DepositionRequest();
        this.participantModel = new Participant();
        this.schedulingLedgerModel = new SchedulingLedger();
        this.consensusTrackingService = new ConsensusTrackingService();
        this.permissionsValidationService = new PermissionsValidationService();

        // Email templates
        this.templates = {
            INITIAL_REQUEST: 'initial_request',
            STATUS_UPDATE: 'status_update',
            CONSENSUS_REACHED: 'consensus_reached',
            REMINDER: 'reminder',
            FINAL_CONFIRMATION: 'final_confirmation',
            CANCELLATION: 'cancellation',
            CONFLICT_NOTIFICATION: 'conflict_notification'
        };

        // Email priorities
        this.priorities = {
            LOW: 'low',
            NORMAL: 'normal',
            HIGH: 'high',
            URGENT: 'urgent'
        };
    }

    /**
     * Generate initial deposition request email
     */
    async generateInitialRequestEmail(depositionId, recipientEmail = null) {
        const startTime = Date.now();

        try {
            logger.info('Generating initial request email', {
                deposition_id: depositionId,
                recipient_email: recipientEmail
            });

            const deposition = await this.depositionRequestModel.getById(depositionId);
            if (!deposition) {
                throw new Error(`Deposition with ID ${depositionId} not found`);
            }

            const participants = await this.participantModel.getByDepositionId(depositionId);
            const recentActivity = await this.schedulingLedgerModel.getByDepositionId(depositionId);

            const emailContent = {
                template: this.templates.INITIAL_REQUEST,
                subject: `Deposition Request: ${deposition.case_name} - ${deposition.deponent_name}`,
                priority: this.priorities.NORMAL,
                deposition_info: {
                    case_name: deposition.case_name,
                    deponent_name: deposition.deponent_name,
                    request_id: deposition.request_id,
                    date_range: deposition.date_range_text,
                    status: deposition.status,
                    created_at: deposition.created_at
                },
                participants: participants.map(p => ({
                    email: p.email,
                    role: p.role,
                    domain: p.domain
                })),
                action_required: {
                    description: 'Please review the deposition request and respond with your availability.',
                    deadline: this.calculateResponseDeadline(deposition.created_at),
                    response_options: ['accept', 'reject', 'counter_propose']
                },
                contact_info: {
                    initiating_email: deposition.initiating_email,
                    initiating_domain: deposition.initiating_domain
                }
            };

            // Add recipient-specific content if specified
            if (recipientEmail) {
                const recipient = participants.find(p => p.email.toLowerCase() === recipientEmail.toLowerCase());
                if (recipient) {
                    emailContent.recipient_info = {
                        role: recipient.role,
                        personalized_message: this.generatePersonalizedMessage(recipient.role, deposition)
                    };
                }
            }

            const htmlContent = this.renderEmailTemplate(emailContent);
            const textContent = this.renderTextVersion(emailContent);

            logger.info('Initial request email generated', {
                deposition_id: depositionId,
                recipient_email: recipientEmail,
                participants_count: participants.length,
                duration: Date.now() - startTime
            });

            return {
                ...emailContent,
                html_content: htmlContent,
                text_content: textContent,
                generated_at: new Date()
            };

        } catch (error) {
            logger.error('Failed to generate initial request email', {
                deposition_id: depositionId,
                recipient_email: recipientEmail,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Generate status update email
     */
    async generateStatusUpdateEmail(depositionId, updateType = 'general') {
        const startTime = Date.now();

        try {
            logger.info('Generating status update email', {
                deposition_id: depositionId,
                update_type: updateType
            });

            const deposition = await this.depositionRequestModel.getById(depositionId);
            const participants = await this.participantModel.getByDepositionId(depositionId);
            const consensusStatus = await this.consensusTrackingService.checkConsensusStatus(depositionId);
            const recentActivity = await this.schedulingLedgerModel.getByDepositionId(depositionId);

            const emailContent = {
                template: this.templates.STATUS_UPDATE,
                subject: `Status Update: ${deposition.case_name} - ${deposition.deponent_name}`,
                priority: this.priorities.NORMAL,
                deposition_info: {
                    case_name: deposition.case_name,
                    deponent_name: deposition.deponent_name,
                    request_id: deposition.request_id,
                    status: deposition.status,
                    last_updated: deposition.updated_at
                },
                consensus_status: {
                    consensus_reached: consensusStatus.consensus_reached,
                    agreement_percentage: consensusStatus.agreement_percentage,
                    total_participants: consensusStatus.total_participants,
                    responses_received: consensusStatus.total_participants - consensusStatus.missing_responses.length,
                    missing_responses: consensusStatus.missing_responses.map(mr => ({
                        email: mr.email,
                        role: mr.role
                    }))
                },
                participant_status: consensusStatus.participant_status.map(ps => ({
                    email: ps.email,
                    role: ps.role,
                    response_type: ps.response_type,
                    response_date: ps.response_date
                })),
                recent_activity: recentActivity.slice(0, 5).map(activity => ({
                    event_type: activity.event_type,
                    created_at: activity.created_at,
                    actor: activity.actor,
                    summary: this.summarizeActivity(activity)
                })),
                next_steps: this.generateNextSteps(consensusStatus, updateType)
            };

            // Add proposed dates analysis if available
            if (consensusStatus.proposed_dates_analysis.total_proposed_dates > 0) {
                emailContent.proposed_dates = {
                    total_proposed: consensusStatus.proposed_dates_analysis.total_proposed_dates,
                    most_supported: consensusStatus.proposed_dates_analysis.most_supported_dates.slice(0, 3)
                };
            }

            const htmlContent = this.renderEmailTemplate(emailContent);
            const textContent = this.renderTextVersion(emailContent);

            logger.info('Status update email generated', {
                deposition_id: depositionId,
                update_type: updateType,
                consensus_reached: consensusStatus.consensus_reached,
                duration: Date.now() - startTime
            });

            return {
                ...emailContent,
                html_content: htmlContent,
                text_content: textContent,
                generated_at: new Date()
            };

        } catch (error) {
            logger.error('Failed to generate status update email', {
                deposition_id: depositionId,
                update_type: updateType,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Generate consensus reached email
     */
    async generateConsensusReachedEmail(depositionId) {
        const startTime = Date.now();

        try {
            logger.info('Generating consensus reached email', { deposition_id: depositionId });

            const deposition = await this.depositionRequestModel.getById(depositionId);
            const consensusStatus = await this.consensusTrackingService.checkConsensusStatus(depositionId);

            if (!consensusStatus.consensus_reached) {
                throw new Error('Consensus has not been reached for this deposition');
            }

            const emailContent = {
                template: this.templates.CONSENSUS_REACHED,
                subject: `✓ Consensus Reached: ${deposition.case_name} - ${deposition.deponent_name}`,
                priority: this.priorities.HIGH,
                deposition_info: {
                    case_name: deposition.case_name,
                    deponent_name: deposition.deponent_name,
                    request_id: deposition.request_id,
                    final_status: 'Consensus Reached'
                },
                consensus_details: {
                    agreement_percentage: consensusStatus.agreement_percentage,
                    consensus_type: consensusStatus.consensus_type,
                    total_participants: consensusStatus.total_participants,
                    accepts: consensusStatus.consensus_details.accepts,
                    achieved_at: new Date()
                },
                final_participants: consensusStatus.participant_status.filter(ps =>
                    ps.response_type === 'accept'
                ).map(ps => ({
                    email: ps.email,
                    role: ps.role,
                    confirmed: true
                })),
                next_steps: [
                    'Final confirmation emails will be sent to all participants',
                    'Calendar invitations will be generated',
                    'All parties will receive detailed scheduling information',
                    'The deposition request will be marked as confirmed'
                ],
                celebration_message: this.generateCelebrationMessage(consensusStatus)
            };

            const htmlContent = this.renderEmailTemplate(emailContent);
            const textContent = this.renderTextVersion(emailContent);

            logger.info('Consensus reached email generated', {
                deposition_id: depositionId,
                agreement_percentage: consensusStatus.agreement_percentage,
                duration: Date.now() - startTime
            });

            return {
                ...emailContent,
                html_content: htmlContent,
                text_content: textContent,
                generated_at: new Date()
            };

        } catch (error) {
            logger.error('Failed to generate consensus reached email', {
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Generate reminder email
     */
    async generateReminderEmail(depositionId, recipientEmail, reminderType = 'follow_up') {
        const startTime = Date.now();

        try {
            logger.info('Generating reminder email', {
                deposition_id: depositionId,
                recipient_email: recipientEmail,
                reminder_type: reminderType
            });

            const deposition = await this.depositionRequestModel.getById(depositionId);
            const participants = await this.participantModel.getByDepositionId(depositionId);
            const recipient = participants.find(p => p.email.toLowerCase() === recipientEmail.toLowerCase());

            if (!recipient) {
                throw new Error(`Recipient ${recipientEmail} is not a participant in this deposition`);
            }

            const consensusStatus = await this.consensusTrackingService.checkConsensusStatus(depositionId);
            const urgencyLevel = this.calculateUrgencyLevel(deposition.created_at, reminderType);

            const emailContent = {
                template: this.templates.REMINDER,
                subject: this.generateReminderSubject(deposition, reminderType, urgencyLevel),
                priority: urgencyLevel === 'urgent' ? this.priorities.URGENT : this.priorities.NORMAL,
                deposition_info: {
                    case_name: deposition.case_name,
                    deponent_name: deposition.deponent_name,
                    request_id: deposition.request_id,
                    original_request_date: deposition.created_at
                },
                recipient_info: {
                    email: recipient.email,
                    role: recipient.role,
                    has_responded: consensusStatus.participant_status.some(ps =>
                        ps.email.toLowerCase() === recipientEmail.toLowerCase()
                    )
                },
                reminder_details: {
                    type: reminderType,
                    urgency: urgencyLevel,
                    days_since_request: this.calculateDaysSince(deposition.created_at),
                    response_deadline: this.calculateResponseDeadline(deposition.created_at)
                },
                current_status: {
                    responses_received: consensusStatus.total_participants - consensusStatus.missing_responses.length,
                    total_participants: consensusStatus.total_participants,
                    consensus_reached: consensusStatus.consensus_reached
                },
                action_required: {
                    description: this.generateReminderActionText(reminderType, recipient.role),
                    response_options: ['accept', 'reject', 'counter_propose'],
                    contact_info: deposition.initiating_email
                },
                motivational_message: this.generateMotivationalMessage(reminderType, urgencyLevel)
            };

            const htmlContent = this.renderEmailTemplate(emailContent);
            const textContent = this.renderTextVersion(emailContent);

            logger.info('Reminder email generated', {
                deposition_id: depositionId,
                recipient_email: recipientEmail,
                reminder_type: reminderType,
                urgency: urgencyLevel,
                duration: Date.now() - startTime
            });

            return {
                ...emailContent,
                html_content: htmlContent,
                text_content: textContent,
                generated_at: new Date()
            };

        } catch (error) {
            logger.error('Failed to generate reminder email', {
                deposition_id: depositionId,
                recipient_email: recipientEmail,
                reminder_type: reminderType,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    /**
     * Generate comprehensive deposition summary report
     */
    async generateDepositionSummaryReport(depositionId) {
        const startTime = Date.now();

        try {
            logger.info('Generating deposition summary report', { deposition_id: depositionId });

            const deposition = await this.depositionRequestModel.getById(depositionId);
            const participants = await this.participantModel.getByDepositionId(depositionId);
            const consensusStatus = await this.consensusTrackingService.checkConsensusStatus(depositionId);
            const activityHistory = await this.schedulingLedgerModel.getByDepositionId(depositionId);
            const activitySummary = await this.schedulingLedgerModel.getDepositionActivitySummary(depositionId);

            const report = {
                report_type: 'deposition_summary',
                generated_at: new Date(),
                deposition_overview: {
                    id: deposition.id,
                    request_id: deposition.request_id,
                    case_name: deposition.case_name,
                    deponent_name: deposition.deponent_name,
                    status: deposition.status,
                    created_at: deposition.created_at,
                    updated_at: deposition.updated_at,
                    initiating_email: deposition.initiating_email,
                    initiating_domain: deposition.initiating_domain,
                    date_range_text: deposition.date_range_text
                },
                participants_summary: {
                    total_count: participants.length,
                    by_role: this.groupParticipantsByRole(participants),
                    by_domain: this.groupParticipantsByDomain(participants),
                    response_status: consensusStatus.participant_status
                },
                consensus_analysis: {
                    current_status: consensusStatus.status,
                    consensus_reached: consensusStatus.consensus_reached,
                    agreement_percentage: consensusStatus.agreement_percentage,
                    threshold_required: consensusStatus.threshold_required,
                    response_breakdown: consensusStatus.consensus_details,
                    missing_responses: consensusStatus.missing_responses,
                    proposed_dates_analysis: consensusStatus.proposed_dates_analysis
                },
                activity_timeline: activityHistory.map(activity => ({
                    timestamp: activity.created_at,
                    event_type: activity.event_type,
                    actor: activity.actor,
                    actor_domain: activity.actor_domain,
                    summary: this.summarizeActivity(activity),
                    details: JSON.parse(activity.event_details)
                })),
                activity_statistics: activitySummary,
                timeline_metrics: {
                    total_duration_hours: this.calculateTotalDuration(deposition.created_at, deposition.updated_at),
                    response_time_analysis: this.analyzeResponseTimes(activityHistory),
                    key_milestones: this.identifyKeyMilestones(activityHistory)
                },
                recommendations: this.generateRecommendations(consensusStatus, activityHistory),
                next_actions: this.generateNextActions(consensusStatus, deposition.status)
            };

            logger.info('Deposition summary report generated', {
                deposition_id: depositionId,
                participants_count: participants.length,
                consensus_reached: consensusStatus.consensus_reached,
                activity_events: activityHistory.length,
                duration: Date.now() - startTime
            });

            return report;

        } catch (error) {
            logger.error('Failed to generate deposition summary report', {
                deposition_id: depositionId,
                error: error.message,
                duration: Date.now() - startTime
            });
            throw error;
        }
    }

    // Helper methods

    calculateResponseDeadline(createdAt, daysFromNow = 7) {
        const deadline = new Date(createdAt);
        deadline.setDate(deadline.getDate() + daysFromNow);
        return deadline;
    }

    calculateDaysSince(date) {
        const now = new Date();
        const diffTime = Math.abs(now - new Date(date));
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    calculateUrgencyLevel(createdAt, reminderType) {
        const daysSince = this.calculateDaysSince(createdAt);

        if (reminderType === 'final_notice' || daysSince > 7) {
            return 'urgent';
        } else if (daysSince > 3) {
            return 'high';
        }
        return 'normal';
    }

    generatePersonalizedMessage(role, deposition) {
        const messages = {
            'attorney': `As an attorney in ${deposition.case_name}, your participation is crucial for scheduling this deposition.`,
            'court_reporter': `Your expertise as a court reporter is needed for ${deposition.deponent_name}'s deposition.`,
            'videographer': `We need your videography services for the ${deposition.deponent_name} deposition.`,
            'witness': `Your testimony is important for the ${deposition.case_name} case.`,
            'interpreter': `Your interpretation services are required for this deposition.`
        };

        return messages[role] || `Your participation in the ${deposition.deponent_name} deposition is requested.`;
    }

    generateReminderSubject(deposition, reminderType, urgencyLevel) {
        const urgencyPrefix = urgencyLevel === 'urgent' ? '🔴 URGENT: ' : '';
        const typeText = {
            'initial_response': 'Response Needed',
            'follow_up': 'Follow-up',
            'final_notice': 'Final Notice',
            'consensus_pending': 'Action Required'
        };

        return `${urgencyPrefix}${typeText[reminderType] || 'Reminder'}: ${deposition.case_name} - ${deposition.deponent_name}`;
    }

    generateReminderActionText(reminderType, role) {
        const actions = {
            'initial_response': 'Please review and respond to the deposition request.',
            'follow_up': 'We have not yet received your response. Please confirm your availability.',
            'final_notice': 'This is the final reminder. Please respond immediately to avoid delays.',
            'consensus_pending': 'We are waiting for your response to reach consensus on scheduling.'
        };

        return actions[reminderType] || 'Please respond to the deposition request.';
    }

    generateMotivationalMessage(reminderType, urgencyLevel) {
        if (urgencyLevel === 'urgent') {
            return 'Your prompt response is critical to avoid scheduling delays that could impact the case timeline.';
        }
        return 'Your timely response helps ensure efficient scheduling for all parties involved.';
    }

    generateCelebrationMessage(consensusStatus) {
        const percentage = Math.round(consensusStatus.agreement_percentage * 100);
        return `Excellent! We achieved ${percentage}% consensus with ${consensusStatus.consensus_details.accepts} participants confirming their availability.`;
    }

    summarizeActivity(activity) {
        const summaries = {
            'deposition_request_created': 'Deposition request initiated',
            'participant_response': 'Participant responded',
            'consensus_check': 'Consensus status evaluated',
            'consensus_reached': 'Consensus achieved',
            'reminder_scheduled': 'Reminder scheduled',
            'reminder_sent': 'Reminder sent'
        };

        return summaries[activity.event_type] || activity.event_type;
    }

    generateNextSteps(consensusStatus, updateType) {
        if (consensusStatus.consensus_reached) {
            return [
                'Send final confirmation to all participants',
                'Generate calendar invitations',
                'Prepare deposition logistics',
                'Archive the scheduling process'
            ];
        }

        const steps = ['Continue monitoring participant responses'];

        if (consensusStatus.missing_responses.length > 0) {
            steps.push(`Send reminders to ${consensusStatus.missing_responses.length} pending participants`);
        }

        if (consensusStatus.proposed_dates_analysis.total_proposed_dates > 0) {
            steps.push('Analyze alternative date proposals');
        }

        return steps;
    }

    groupParticipantsByRole(participants) {
        return participants.reduce((acc, p) => {
            acc[p.role] = (acc[p.role] || 0) + 1;
            return acc;
        }, {});
    }

    groupParticipantsByDomain(participants) {
        return participants.reduce((acc, p) => {
            acc[p.domain] = (acc[p.domain] || 0) + 1;
            return acc;
        }, {});
    }

    calculateTotalDuration(startDate, endDate) {
        const diffTime = Math.abs(new Date(endDate) - new Date(startDate));
        return Math.round(diffTime / (1000 * 60 * 60)); // hours
    }

    analyzeResponseTimes(activityHistory) {
        const responses = activityHistory.filter(a => a.event_type === 'participant_response');
        if (responses.length === 0) return null;

        const responseTimes = responses.map(r => {
            const requestTime = activityHistory.find(a => a.event_type === 'deposition_request_created')?.created_at;
            if (!requestTime) return null;

            const diffTime = new Date(r.created_at) - new Date(requestTime);
            return Math.round(diffTime / (1000 * 60 * 60)); // hours
        }).filter(t => t !== null);

        if (responseTimes.length === 0) return null;

        return {
            average_hours: responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
            fastest_hours: Math.min(...responseTimes),
            slowest_hours: Math.max(...responseTimes),
            total_responses: responseTimes.length
        };
    }

    identifyKeyMilestones(activityHistory) {
        const milestones = [];

        const requestCreated = activityHistory.find(a => a.event_type === 'deposition_request_created');
        if (requestCreated) {
            milestones.push({
                event: 'Request Initiated',
                timestamp: requestCreated.created_at,
                actor: requestCreated.actor
            });
        }

        const firstResponse = activityHistory.find(a => a.event_type === 'participant_response');
        if (firstResponse) {
            milestones.push({
                event: 'First Response Received',
                timestamp: firstResponse.created_at,
                actor: firstResponse.actor
            });
        }

        const consensusReached = activityHistory.find(a => a.event_type === 'consensus_reached');
        if (consensusReached) {
            milestones.push({
                event: 'Consensus Reached',
                timestamp: consensusReached.created_at,
                actor: consensusReached.actor
            });
        }

        return milestones;
    }

    generateRecommendations(consensusStatus, activityHistory) {
        const recommendations = [];

        if (!consensusStatus.consensus_reached) {
            if (consensusStatus.missing_responses.length > 0) {
                recommendations.push(`Send targeted reminders to ${consensusStatus.missing_responses.length} non-responsive participants`);
            }

            if (consensusStatus.proposed_dates_analysis.total_proposed_dates > 0) {
                recommendations.push('Consider the most supported alternative dates from counter-proposals');
            }

            if (consensusStatus.agreement_percentage < 0.3) {
                recommendations.push('Review and potentially revise the proposed scheduling parameters');
            }
        }

        return recommendations;
    }

    generateNextActions(consensusStatus, depositionStatus) {
        if (consensusStatus.consensus_reached) {
            return [
                'Send final confirmation emails',
                'Generate calendar invitations',
                'Update deposition status to confirmed',
                'Begin logistics coordination'
            ];
        }

        return [
            'Monitor pending responses',
            'Send follow-up reminders as needed',
            'Analyze alternative proposals',
            'Escalate if no progress within deadline'
        ];
    }

    renderEmailTemplate(emailContent) {
        // This would integrate with a proper email template engine
        // For now, return a basic HTML structure
        return `
            <html>
                <body>
                    <h2>${emailContent.subject}</h2>
                    <p>This is a generated email for deposition: ${emailContent.deposition_info?.case_name}</p>
                    <p>Template: ${emailContent.template}</p>
                    <p>Priority: ${emailContent.priority}</p>
                </body>
            </html>
        `;
    }

    renderTextVersion(emailContent) {
        // Generate plain text version
        return `
${emailContent.subject}

Deposition: ${emailContent.deposition_info?.case_name}
Template: ${emailContent.template}
Priority: ${emailContent.priority}

This is a generated email summary.
        `.trim();
    }
}

module.exports = SummaryEmailGenerationService;
