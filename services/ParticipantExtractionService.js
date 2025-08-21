/**
 * Participant Extraction Service
 * Identifies, categorizes, and extracts participant information from emails
 */

const { logger } = require('../config/logging-config');

class ParticipantExtractionService {
    constructor() {
        this.participantRoles = {
            attorneys: [
                'attorney', 'lawyer', 'counsel', 'plaintiff attorney', 'defense attorney',
                'defendant attorney', 'opposing counsel', 'lead attorney', 'associate attorney',
                'partner', 'senior partner', 'junior partner', 'of counsel'
            ],
            deponents: [
                'deponent', 'witness', 'expert witness', 'fact witness', 'lay witness',
                'corporate representative', 'designated witness', '30(b)(6) witness',
                'expert', 'consultant', 'specialist'
            ],
            support: [
                'court reporter', 'stenographer', 'videographer', 'interpreter',
                'translator', 'paralegal', 'legal assistant', 'administrative assistant',
                'coordinator', 'scheduler', 'case manager'
            ],
            parties: [
                'plaintiff', 'defendant', 'respondent', 'petitioner', 'claimant',
                'respondent', 'appellant', 'appellee', 'cross-complainant',
                'cross-defendant', 'third-party plaintiff', 'third-party defendant'
            ]
        };

        this.roleKeywords = {
            'attorney': ['esq', 'esquire', 'attorney', 'lawyer', 'counsel'],
            'expert': ['expert', 'specialist', 'consultant', 'professional'],
            'witness': ['witness', 'deponent', 'testimony'],
            'court_reporter': ['court reporter', 'stenographer', 'transcription'],
            'interpreter': ['interpreter', 'translator', 'language'],
            'paralegal': ['paralegal', 'legal assistant', 'assistant'],
            'party': ['plaintiff', 'defendant', 'respondent', 'petitioner']
        };

        this.extractionPatterns = {
            email: /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
            phone: /(\+?1?[-.\s]?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4})/g,
            name: /([A-Z][a-z]+ [A-Z][a-z]+)/g,
            firm: /([A-Z][a-z]+(?: & [A-Z][a-z]+)* (?:Law Firm|LLP|LLC|P\.?C\.?|Associates?))/gi
        };
    }

    /**
     * Extract participants from email content
     */
    async extractParticipants(emailData, parsedData) {
        try {
            logger.info('Extracting participants from email', {
                emailId: emailData.id,
                subject: emailData.subject
            });

            const participants = [];

            // Extract from parsed data if available
            if (parsedData.participants && Array.isArray(parsedData.participants)) {
                for (const participant of parsedData.participants) {
                    const extractedParticipant = this.processParticipant(participant, emailData);
                    if (extractedParticipant) {
                        participants.push(extractedParticipant);
                    }
                }
            }

            // Extract from email body using pattern matching
            const bodyParticipants = this.extractFromText(emailData.body || '');
            participants.push(...bodyParticipants);

            // Extract from email headers
            const headerParticipants = this.extractFromHeaders(emailData);
            participants.push(...headerParticipants);

            // Remove duplicates and merge similar participants
            const uniqueParticipants = this.deduplicateParticipants(participants);

            // Categorize participants
            const categorizedParticipants = uniqueParticipants.map(participant => 
                this.categorizeParticipant(participant)
            );

            logger.info('Participant extraction completed', {
                emailId: emailData.id,
                participantCount: categorizedParticipants.length,
                categories: this.getCategoryCounts(categorizedParticipants)
            });

            return categorizedParticipants;

        } catch (error) {
            logger.error('Failed to extract participants', {
                emailId: emailData.id,
                error: error.message
            });
            return [];
        }
    }

    /**
     * Process participant from parsed data
     */
    processParticipant(participant, emailData) {
        try {
            return {
                name: participant.name || null,
                role: participant.role || null,
                email: participant.email || null,
                phone: participant.phone || null,
                firm: participant.firm || null,
                confidence: participant.confidence || 0.8,
                source: 'parsed_data',
                extractedAt: new Date()
            };
        } catch (error) {
            logger.warn('Failed to process participant from parsed data', {
                participant,
                error: error.message
            });
            return null;
        }
    }

    /**
     * Extract participants from text content
     */
    extractFromText(text) {
        const participants = [];
        
        // Extract email addresses
        const emailMatches = text.match(this.extractionPatterns.email) || [];
        for (const email of emailMatches) {
            const name = this.extractNameFromEmail(email);
            if (name) {
                participants.push({
                    name: name,
                    role: this.inferRoleFromContext(text, name),
                    email: email,
                    phone: null,
                    firm: null,
                    confidence: 0.6,
                    source: 'text_extraction',
                    extractedAt: new Date()
                });
            }
        }

        // Extract phone numbers with context
        const phoneMatches = text.match(this.extractionPatterns.phone) || [];
        for (const phone of phoneMatches) {
            const context = this.getPhoneContext(text, phone);
            if (context.name) {
                participants.push({
                    name: context.name,
                    role: context.role,
                    email: null,
                    phone: phone,
                    firm: context.firm,
                    confidence: 0.5,
                    source: 'text_extraction',
                    extractedAt: new Date()
                });
            }
        }

        // Extract law firm names
        const firmMatches = text.match(this.extractionPatterns.firm) || [];
        for (const firm of firmMatches) {
            const context = this.getFirmContext(text, firm);
            if (context.name) {
                participants.push({
                    name: context.name,
                    role: 'attorney',
                    email: context.email,
                    phone: context.phone,
                    firm: firm,
                    confidence: 0.7,
                    source: 'text_extraction',
                    extractedAt: new Date()
                });
            }
        }

        return participants;
    }

    /**
     * Extract participants from email headers
     */
    extractFromHeaders(emailData) {
        const participants = [];

        // Extract from From field
        if (emailData.from) {
            const fromParticipant = this.extractFromHeader(emailData.from, 'from');
            if (fromParticipant) {
                participants.push(fromParticipant);
            }
        }

        // Extract from To field
        if (emailData.to) {
            const toParticipants = this.extractFromHeader(emailData.to, 'to');
            if (Array.isArray(toParticipants)) {
                participants.push(...toParticipants);
            } else if (toParticipants) {
                participants.push(toParticipants);
            }
        }

        // Extract from CC field
        if (emailData.cc) {
            const ccParticipants = this.extractFromHeader(emailData.cc, 'cc');
            if (Array.isArray(ccParticipants)) {
                participants.push(...ccParticipants);
            } else if (ccParticipants) {
                participants.push(ccParticipants);
            }
        }

        return participants;
    }

    /**
     * Extract participant from email header
     */
    extractFromHeader(headerValue, headerType) {
        try {
            // Handle multiple email addresses
            if (headerValue.includes(',')) {
                const addresses = headerValue.split(',').map(addr => addr.trim());
                return addresses.map(addr => this.parseEmailAddress(addr, headerType));
            }

            return this.parseEmailAddress(headerValue, headerType);
        } catch (error) {
            logger.warn('Failed to extract from header', {
                headerValue,
                headerType,
                error: error.message
            });
            return null;
        }
    }

    /**
     * Parse email address and extract participant info
     */
    parseEmailAddress(emailString, headerType) {
        // Extract email address
        const emailMatch = emailString.match(this.extractionPatterns.email);
        if (!emailMatch) return null;

        const email = emailMatch[0];
        
        // Extract name from email string
        let name = null;
        if (emailString.includes('<') && emailString.includes('>')) {
            // Format: "Name <email@domain.com>"
            const nameMatch = emailString.match(/^([^<]+)</);
            if (nameMatch) {
                name = nameMatch[1].trim().replace(/"/g, '');
            }
        } else if (emailString !== email) {
            // Format: "Name email@domain.com"
            name = emailString.replace(email, '').trim();
        }

        // If no name found, try to extract from email
        if (!name) {
            name = this.extractNameFromEmail(email);
        }

        return {
            name: name,
            role: this.inferRoleFromEmail(email, headerType),
            email: email,
            phone: null,
            firm: this.inferFirmFromEmail(email),
            confidence: 0.8,
            source: `header_${headerType}`,
            extractedAt: new Date()
        };
    }

    /**
     * Extract name from email address
     */
    extractNameFromEmail(email) {
        const localPart = email.split('@')[0];
        
        // Handle common patterns
        if (localPart.includes('.')) {
            // Format: first.last@domain.com
            return localPart.split('.').map(part => 
                part.charAt(0).toUpperCase() + part.slice(1)
            ).join(' ');
        } else if (localPart.includes('_')) {
            // Format: first_last@domain.com
            return localPart.split('_').map(part => 
                part.charAt(0).toUpperCase() + part.slice(1)
            ).join(' ');
        } else if (localPart.includes('-')) {
            // Format: first-last@domain.com
            return localPart.split('-').map(part => 
                part.charAt(0).toUpperCase() + part.slice(1)
            ).join(' ');
        }

        // Try to extract from common patterns
        const namePatterns = [
            /^([a-z]+)([A-Z][a-z]+)$/, // firstLast
            /^([A-Z][a-z]+)([A-Z][a-z]+)$/, // FirstLast
        ];

        for (const pattern of namePatterns) {
            const match = localPart.match(pattern);
            if (match) {
                return match.slice(1).join(' ');
            }
        }

        return null;
    }

    /**
     * Infer role from email address and header type
     */
    inferRoleFromEmail(email, headerType) {
        const domain = email.split('@')[1].toLowerCase();
        
        // Check for law firm domains
        if (domain.includes('law') || domain.includes('legal') || 
            domain.includes('attorney') || domain.includes('counsel')) {
            return 'attorney';
        }

        // Check for court reporter domains
        if (domain.includes('court') || domain.includes('reporting') || 
            domain.includes('steno')) {
            return 'court_reporter';
        }

        // Check for interpreter domains
        if (domain.includes('interpreter') || domain.includes('translation') || 
            domain.includes('language')) {
            return 'interpreter';
        }

        // Default based on header type
        switch (headerType) {
            case 'from':
                return 'requesting_attorney';
            case 'to':
                return 'recipient';
            case 'cc':
                return 'cc_recipient';
            default:
                return 'participant';
        }
    }

    /**
     * Infer firm from email domain
     */
    inferFirmFromEmail(email) {
        const domain = email.split('@')[1];
        
        // Extract firm name from domain
        const domainParts = domain.split('.');
        if (domainParts.length >= 2) {
            const firmPart = domainParts[domainParts.length - 2];
            return firmPart.split('-').map(part => 
                part.charAt(0).toUpperCase() + part.slice(1)
            ).join(' ');
        }

        return null;
    }

    /**
     * Infer role from context
     */
    inferRoleFromContext(text, name) {
        const nameRegex = new RegExp(name.replace(/\s+/g, '\\s+'), 'i');
        const context = this.getContextAround(text, nameRegex);
        
        // Check for role keywords in context
        for (const [role, keywords] of Object.entries(this.roleKeywords)) {
            for (const keyword of keywords) {
                if (context.toLowerCase().includes(keyword.toLowerCase())) {
                    return role;
                }
            }
        }

        return 'participant';
    }

    /**
     * Get context around a match
     */
    getContextAround(text, regex, contextLength = 100) {
        const match = text.match(regex);
        if (!match) return '';

        const start = Math.max(0, match.index - contextLength);
        const end = Math.min(text.length, match.index + match[0].length + contextLength);
        
        return text.substring(start, end);
    }

    /**
     * Get phone number context
     */
    getPhoneContext(text, phone) {
        const context = this.getContextAround(text, new RegExp(phone.replace(/[.\-\(\)\s]/g, '\\$&')), 50);
        
        // Look for name patterns near phone number
        const nameMatch = context.match(this.extractionPatterns.name);
        const firmMatch = context.match(this.extractionPatterns.firm);
        
        return {
            name: nameMatch ? nameMatch[0] : null,
            role: this.inferRoleFromContext(context, nameMatch ? nameMatch[0] : ''),
            firm: firmMatch ? firmMatch[0] : null
        };
    }

    /**
     * Get firm context
     */
    getFirmContext(text, firm) {
        const context = this.getContextAround(text, new RegExp(firm.replace(/[.\-\(\)\s]/g, '\\$&')), 100);
        
        // Look for associated information
        const nameMatch = context.match(this.extractionPatterns.name);
        const emailMatch = context.match(this.extractionPatterns.email);
        const phoneMatch = context.match(this.extractionPatterns.phone);
        
        return {
            name: nameMatch ? nameMatch[0] : null,
            email: emailMatch ? emailMatch[0] : null,
            phone: phoneMatch ? phoneMatch[0] : null
        };
    }

    /**
     * Remove duplicate participants
     */
    deduplicateParticipants(participants) {
        const uniqueParticipants = [];
        const seen = new Set();

        for (const participant of participants) {
            const key = this.getParticipantKey(participant);
            if (!seen.has(key)) {
                seen.add(key);
                uniqueParticipants.push(participant);
            } else {
                // Merge with existing participant
                const existing = uniqueParticipants.find(p => this.getParticipantKey(p) === key);
                if (existing) {
                    this.mergeParticipants(existing, participant);
                }
            }
        }

        return uniqueParticipants;
    }

    /**
     * Get unique key for participant
     */
    getParticipantKey(participant) {
        if (participant.email) {
            return `email:${participant.email.toLowerCase()}`;
        }
        if (participant.phone) {
            return `phone:${participant.phone.replace(/\D/g, '')}`;
        }
        if (participant.name) {
            return `name:${participant.name.toLowerCase()}`;
        }
        return `unknown:${Date.now()}`;
    }

    /**
     * Merge participant information
     */
    mergeParticipants(existing, newParticipant) {
        // Merge names
        if (!existing.name && newParticipant.name) {
            existing.name = newParticipant.name;
        }

        // Merge emails
        if (!existing.email && newParticipant.email) {
            existing.email = newParticipant.email;
        }

        // Merge phones
        if (!existing.phone && newParticipant.phone) {
            existing.phone = newParticipant.phone;
        }

        // Merge firms
        if (!existing.firm && newParticipant.firm) {
            existing.firm = newParticipant.firm;
        }

        // Merge roles (keep more specific one)
        if (newParticipant.role && newParticipant.role !== 'participant') {
            existing.role = newParticipant.role;
        }

        // Update confidence (take higher)
        existing.confidence = Math.max(existing.confidence, newParticipant.confidence);

        // Update sources
        if (!existing.sources) existing.sources = [existing.source];
        if (!existing.sources.includes(newParticipant.source)) {
            existing.sources.push(newParticipant.source);
        }
    }

    /**
     * Categorize participant
     */
    categorizeParticipant(participant) {
        const category = this.determineCategory(participant);
        
        return {
            ...participant,
            category: category,
            priority: this.getCategoryPriority(category),
            isRequired: this.isRequiredParticipant(category)
        };
    }

    /**
     * Determine participant category
     */
    determineCategory(participant) {
        const role = participant.role?.toLowerCase() || '';
        
        // Check for attorney roles
        if (this.participantRoles.attorneys.some(attorneyRole => 
            role.includes(attorneyRole.toLowerCase()))) {
            return 'attorney';
        }

        // Check for deponent roles
        if (this.participantRoles.deponents.some(deponentRole => 
            role.includes(deponentRole.toLowerCase()))) {
            return 'deponent';
        }

        // Check for support roles
        if (this.participantRoles.support.some(supportRole => 
            role.includes(supportRole.toLowerCase()))) {
            return 'support';
        }

        // Check for party roles
        if (this.participantRoles.parties.some(partyRole => 
            role.includes(partyRole.toLowerCase()))) {
            return 'party';
        }

        // Default categorization based on email domain
        if (participant.email) {
            const domain = participant.email.split('@')[1].toLowerCase();
            if (domain.includes('court') || domain.includes('gov')) {
                return 'court';
            }
            if (domain.includes('law') || domain.includes('legal')) {
                return 'attorney';
            }
        }

        return 'other';
    }

    /**
     * Get category priority
     */
    getCategoryPriority(category) {
        const priorities = {
            'deponent': 1,
            'attorney': 2,
            'party': 3,
            'support': 4,
            'court': 5,
            'other': 6
        };
        return priorities[category] || 6;
    }

    /**
     * Check if participant is required
     */
    isRequiredParticipant(category) {
        return ['deponent', 'attorney'].includes(category);
    }

    /**
     * Get category counts
     */
    getCategoryCounts(participants) {
        const counts = {};
        for (const participant of participants) {
            const category = participant.category;
            counts[category] = (counts[category] || 0) + 1;
        }
        return counts;
    }

    /**
     * Get extraction statistics
     */
    getExtractionStats() {
        return {
            participantRoles: Object.keys(this.participantRoles),
            roleKeywords: Object.keys(this.roleKeywords),
            extractionPatterns: Object.keys(this.extractionPatterns)
        };
    }
}

module.exports = ParticipantExtractionService;
