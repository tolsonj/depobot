/**
 * Domain Verification Service
 * Verifies if initiating firms are from approved domains
 */

const { logger } = require('../config/logging-config');
const ApprovedDomain = require('../models/ApprovedDomain');

class DomainVerificationService {
    constructor() {
        this.approvedDomainModel = new ApprovedDomain();
        this.verificationCache = new Map();
        this.cacheExpiry = 30 * 60 * 1000; // 30 minutes
    }

    /**
     * Verify domain for initiating firm
     */
    async verifyDomain(domain, emailData = null) {
        try {
            logger.info('Verifying domain', { domain });

            // Check cache first
            const cacheKey = domain.toLowerCase();
            const cachedResult = this.getCachedVerification(cacheKey);
            if (cachedResult) {
                logger.info('Domain verification result from cache', { 
                    domain, 
                    isApproved: cachedResult.isApproved 
                });
                return cachedResult;
            }

            // Extract domain from email if provided
            const extractedDomain = domain || this.extractDomainFromEmail(emailData);
            if (!extractedDomain) {
                const result = {
                    isApproved: false,
                    domain: null,
                    reason: 'No domain provided or could not extract domain',
                    confidence: 0.0,
                    verificationMethod: 'none'
                };
                this.cacheVerification(cacheKey, result);
                return result;
            }

            // Normalize domain
            const normalizedDomain = this.normalizeDomain(extractedDomain);

            // Check if domain is in approved domains database
            const approvedDomain = await this.checkApprovedDomain(normalizedDomain);
            if (approvedDomain) {
                const result = {
                    isApproved: true,
                    domain: normalizedDomain,
                    approvedDomain: approvedDomain,
                    reason: 'Domain found in approved domains database',
                    confidence: 1.0,
                    verificationMethod: 'database'
                };
                this.cacheVerification(cacheKey, result);
                return result;
            }

            // Check for subdomain matches
            const subdomainMatch = await this.checkSubdomainMatch(normalizedDomain);
            if (subdomainMatch) {
                const result = {
                    isApproved: true,
                    domain: normalizedDomain,
                    approvedDomain: subdomainMatch,
                    reason: 'Subdomain match found in approved domains',
                    confidence: 0.9,
                    verificationMethod: 'subdomain'
                };
                this.cacheVerification(cacheKey, result);
                return result;
            }

            // Check for domain similarity
            const similarityMatch = await this.checkDomainSimilarity(normalizedDomain);
            if (similarityMatch) {
                const result = {
                    isApproved: true,
                    domain: normalizedDomain,
                    approvedDomain: similarityMatch,
                    reason: 'Domain similarity match found',
                    confidence: 0.7,
                    verificationMethod: 'similarity'
                };
                this.cacheVerification(cacheKey, result);
                return result;
            }

            // Domain not approved
            const result = {
                isApproved: false,
                domain: normalizedDomain,
                reason: 'Domain not found in approved domains database',
                confidence: 0.0,
                verificationMethod: 'database'
            };
            this.cacheVerification(cacheKey, result);
            return result;

        } catch (error) {
            logger.error('Failed to verify domain', {
                domain,
                error: error.message
            });
            
            return {
                isApproved: false,
                domain: domain,
                reason: 'Verification failed due to error',
                confidence: 0.0,
                verificationMethod: 'error'
            };
        }
    }

    /**
     * Extract domain from email data
     */
    extractDomainFromEmail(emailData) {
        if (!emailData) return null;

        // Try to extract from From field first
        if (emailData.from) {
            const domain = this.extractDomainFromString(emailData.from);
            if (domain) return domain;
        }

        // Try to extract from requesting_email in parsed data
        if (emailData.requesting_email) {
            const domain = this.extractDomainFromString(emailData.requesting_email);
            if (domain) return domain;
        }

        // Try to extract from extracted_emails
        if (emailData.extracted_emails && emailData.extracted_emails.length > 0) {
            for (const email of emailData.extracted_emails) {
                const domain = this.extractDomainFromString(email);
                if (domain) return domain;
            }
        }

        return null;
    }

    /**
     * Extract domain from string
     */
    extractDomainFromString(str) {
        if (!str) return null;

        // Email pattern
        const emailMatch = str.match(/[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
        if (emailMatch) {
            return emailMatch[1];
        }

        // URL pattern
        const urlMatch = str.match(/https?:\/\/([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
        if (urlMatch) {
            return urlMatch[1];
        }

        // Domain pattern
        const domainMatch = str.match(/([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
        if (domainMatch) {
            return domainMatch[1];
        }

        return null;
    }

    /**
     * Normalize domain
     */
    normalizeDomain(domain) {
        if (!domain) return null;

        // Convert to lowercase
        let normalized = domain.toLowerCase();

        // Remove protocol if present
        normalized = normalized.replace(/^https?:\/\//, '');

        // Remove www prefix
        normalized = normalized.replace(/^www\./, '');

        // Remove trailing slash
        normalized = normalized.replace(/\/$/, '');

        // Remove port if present
        normalized = normalized.replace(/:\d+$/, '');

        return normalized;
    }

    /**
     * Check if domain is in approved domains database
     */
    async checkApprovedDomain(domain) {
        try {
            const approvedDomain = await this.approvedDomainModel.getByDomainName(domain);
            return approvedDomain && approvedDomain.status === 'Active' ? approvedDomain : null;
        } catch (error) {
            logger.error('Failed to check approved domain', {
                domain,
                error: error.message
            });
            return null;
        }
    }

    /**
     * Check for subdomain matches
     */
    async checkSubdomainMatch(domain) {
        try {
            // Get all approved domains
            const approvedDomains = await this.approvedDomainModel.getAll({ status: 'Active' });
            
            for (const approvedDomain of approvedDomains) {
                const approvedDomainName = approvedDomain.domain_name.toLowerCase();
                
                // Check if domain is a subdomain of approved domain
                if (domain.endsWith('.' + approvedDomainName)) {
                    return approvedDomain;
                }
                
                // Check if approved domain is a subdomain of domain
                if (approvedDomainName.endsWith('.' + domain)) {
                    return approvedDomain;
                }
            }
            
            return null;
        } catch (error) {
            logger.error('Failed to check subdomain match', {
                domain,
                error: error.message
            });
            return null;
        }
    }

    /**
     * Check for domain similarity
     */
    async checkDomainSimilarity(domain) {
        try {
            // Get all approved domains
            const approvedDomains = await this.approvedDomainModel.getAll({ status: 'Active' });
            
            let bestMatch = null;
            let bestSimilarity = 0.8; // Minimum similarity threshold

            for (const approvedDomain of approvedDomains) {
                const approvedDomainName = approvedDomain.domain_name.toLowerCase();
                const similarity = this.calculateDomainSimilarity(domain, approvedDomainName);
                
                if (similarity > bestSimilarity) {
                    bestSimilarity = similarity;
                    bestMatch = approvedDomain;
                }
            }
            
            return bestMatch;
        } catch (error) {
            logger.error('Failed to check domain similarity', {
                domain,
                error: error.message
            });
            return null;
        }
    }

    /**
     * Calculate domain similarity
     */
    calculateDomainSimilarity(domain1, domain2) {
        // Remove common TLDs for comparison
        const cleanDomain1 = domain1.replace(/\.(com|org|net|edu|gov|mil|int)$/, '');
        const cleanDomain2 = domain2.replace(/\.(com|org|net|edu|gov|mil|int)$/, '');
        
        // Calculate Levenshtein distance
        const distance = this.levenshteinDistance(cleanDomain1, cleanDomain2);
        const maxLength = Math.max(cleanDomain1.length, cleanDomain2.length);
        
        return maxLength > 0 ? 1 - (distance / maxLength) : 0;
    }

    /**
     * Calculate Levenshtein distance between two strings
     */
    levenshteinDistance(str1, str2) {
        const matrix = [];

        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }

        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }

        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }

        return matrix[str2.length][str1.length];
    }

    /**
     * Verify multiple domains
     */
    async verifyMultipleDomains(domains, emailData = null) {
        const results = [];
        
        for (const domain of domains) {
            const result = await this.verifyDomain(domain, emailData);
            results.push(result);
        }
        
        return results;
    }

    /**
     * Get verification statistics
     */
    async getVerificationStats() {
        try {
            const stats = await this.approvedDomainModel.getStatistics();
            const cacheStats = this.getCacheStats();
            
            return {
                approvedDomains: stats,
                cacheStats: cacheStats,
                totalVerified: this.getTotalVerifiedCount()
            };
        } catch (error) {
            logger.error('Failed to get verification stats', { error: error.message });
            return null;
        }
    }

    /**
     * Get cached verification result
     */
    getCachedVerification(domain) {
        const cached = this.verificationCache.get(domain);
        if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
            return cached.result;
        }
        
        // Remove expired cache entry
        if (cached) {
            this.verificationCache.delete(domain);
        }
        
        return null;
    }

    /**
     * Cache verification result
     */
    cacheVerification(domain, result) {
        this.verificationCache.set(domain, {
            result: result,
            timestamp: Date.now()
        });
    }

    /**
     * Get cache statistics
     */
    getCacheStats() {
        const now = Date.now();
        let validEntries = 0;
        let expiredEntries = 0;

        for (const [domain, cached] of this.verificationCache.entries()) {
            if (now - cached.timestamp < this.cacheExpiry) {
                validEntries++;
            } else {
                expiredEntries++;
                this.verificationCache.delete(domain);
            }
        }

        return {
            totalEntries: validEntries + expiredEntries,
            validEntries: validEntries,
            expiredEntries: expiredEntries,
            cacheSize: this.verificationCache.size
        };
    }

    /**
     * Get total verified count
     */
    getTotalVerifiedCount() {
        let verifiedCount = 0;
        let totalCount = 0;

        for (const [domain, cached] of this.verificationCache.entries()) {
            if (Date.now() - cached.timestamp < this.cacheExpiry) {
                totalCount++;
                if (cached.result.isApproved) {
                    verifiedCount++;
                }
            }
        }

        return {
            verified: verifiedCount,
            total: totalCount,
            percentage: totalCount > 0 ? (verifiedCount / totalCount) * 100 : 0
        };
    }

    /**
     * Clear verification cache
     */
    clearCache() {
        this.verificationCache.clear();
        logger.info('Domain verification cache cleared');
    }

    /**
     * Add domain to approved list
     */
    async addApprovedDomain(domainData) {
        try {
            const result = await this.approvedDomainModel.create(domainData);
            logger.info('Added domain to approved list', {
                domain: domainData.domain_name,
                id: result.id
            });
            return result;
        } catch (error) {
            logger.error('Failed to add approved domain', {
                domain: domainData.domain_name,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Remove domain from approved list
     */
    async removeApprovedDomain(domainId) {
        try {
            const result = await this.approvedDomainModel.delete(domainId);
            logger.info('Removed domain from approved list', {
                domainId: domainId
            });
            return result;
        } catch (error) {
            logger.error('Failed to remove approved domain', {
                domainId: domainId,
                error: error.message
            });
            throw error;
        }
    }
}

module.exports = DomainVerificationService;
