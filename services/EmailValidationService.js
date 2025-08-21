/**
 * Email Validation Service
 * Validates deposition request emails for required fields and completeness
 */

const { logger } = require('../config/logging-config');

class EmailValidationService {
    constructor() {
        this.requiredFields = {
            case: ['case_number', 'case_name'],
            deponent: ['deponent_name', 'deponent_role'],
            requesting: ['requesting_attorney', 'requesting_firm', 'requesting_email'],
            scheduling: ['date_range', 'location_preferences'],
            contact: ['requesting_email', 'requesting_phone']
        };

        this.fieldWeights = {
            case_number: 0.15,
            case_name: 0.10,
            deponent_name: 0.20,
            deponent_role: 0.10,
            requesting_attorney: 0.15,
            requesting_firm: 0.10,
            requesting_email: 0.10,
            requesting_phone: 0.05,
            date_range: 0.15,
            location_preferences: 0.05,
            special_requirements: 0.05
        };

        this.validationRules = {
            email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            phone: /^[\+]?[1-9][\d]{7,15}$/,
            date: /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/,
            caseNumber: /^[A-Z]{2,4}-\d{4}-\d{6}$|^CV-\d{4}-\d{6}$|^[A-Z]+\d{4}-\d{6}$/
        };
    }

    /**
     * Validate email content for required fields
     */
    async validateEmailContent(emailData, parsedData) {
        try {
            logger.info('Validating email content', {
                emailId: emailData.id,
                subject: emailData.subject
            });

            const validationResult = {
                isValid: false,
                score: 0,
                missingFields: [],
                invalidFields: [],
                recommendations: [],
                fieldQuality: {},
                overallQuality: 'poor'
            };

            // Check if it's a deposition request
            if (!parsedData.is_deposition_request) {
                validationResult.recommendations.push('Email does not appear to be a deposition request');
                return validationResult;
            }

            // Validate each field category
            const categoryResults = {
                case: this.validateCaseInfo(parsedData),
                deponent: this.validateDeponentInfo(parsedData),
                requesting: this.validateRequestingInfo(parsedData),
                scheduling: this.validateSchedulingInfo(parsedData),
                contact: this.validateContactInfo(parsedData)
            };

            // Calculate overall score
            validationResult.score = this.calculateOverallScore(categoryResults);
            validationResult.fieldQuality = categoryResults;

            // Determine missing fields
            validationResult.missingFields = this.getMissingFields(categoryResults);

            // Determine invalid fields
            validationResult.invalidFields = this.getInvalidFields(parsedData);

            // Generate recommendations
            validationResult.recommendations = this.generateRecommendations(
                validationResult.missingFields,
                validationResult.invalidFields,
                categoryResults
            );

            // Determine overall quality
            validationResult.overallQuality = this.determineQuality(validationResult.score);

            // Determine if email is valid
            validationResult.isValid = validationResult.score >= 0.7 && 
                                      validationResult.missingFields.length <= 2;

            logger.info('Email validation completed', {
                emailId: emailData.id,
                score: validationResult.score,
                isValid: validationResult.isValid,
                missingFields: validationResult.missingFields.length,
                quality: validationResult.overallQuality
            });

            return validationResult;

        } catch (error) {
            logger.error('Failed to validate email content', {
                emailId: emailData.id,
                error: error.message
            });
            
            return {
                isValid: false,
                score: 0,
                missingFields: ['validation_failed'],
                invalidFields: [],
                recommendations: ['Failed to validate email content'],
                fieldQuality: {},
                overallQuality: 'poor'
            };
        }
    }

    /**
     * Validate case information
     */
    validateCaseInfo(parsedData) {
        const result = {
            score: 0,
            missing: [],
            invalid: [],
            quality: 'poor'
        };

        // Check case number
        if (!parsedData.case_number) {
            result.missing.push('case_number');
        } else if (!this.isValidCaseNumber(parsedData.case_number)) {
            result.invalid.push('case_number');
        }

        // Check case name
        if (!parsedData.case_name) {
            result.missing.push('case_name');
        }

        // Calculate score
        const totalFields = this.requiredFields.case.length;
        const validFields = totalFields - result.missing.length - result.invalid.length;
        result.score = validFields / totalFields;

        // Determine quality
        result.quality = this.determineFieldQuality(result.score);

        return result;
    }

    /**
     * Validate deponent information
     */
    validateDeponentInfo(parsedData) {
        const result = {
            score: 0,
            missing: [],
            invalid: [],
            quality: 'poor'
        };

        // Check deponent name
        if (!parsedData.deponent_name) {
            result.missing.push('deponent_name');
        }

        // Check deponent role
        if (!parsedData.deponent_role) {
            result.missing.push('deponent_role');
        }

        // Calculate score
        const totalFields = this.requiredFields.deponent.length;
        const validFields = totalFields - result.missing.length - result.invalid.length;
        result.score = validFields / totalFields;

        // Determine quality
        result.quality = this.determineFieldQuality(result.score);

        return result;
    }

    /**
     * Validate requesting party information
     */
    validateRequestingInfo(parsedData) {
        const result = {
            score: 0,
            missing: [],
            invalid: [],
            quality: 'poor'
        };

        // Check requesting attorney
        if (!parsedData.requesting_attorney) {
            result.missing.push('requesting_attorney');
        }

        // Check requesting firm
        if (!parsedData.requesting_firm) {
            result.missing.push('requesting_firm');
        }

        // Check requesting email
        if (!parsedData.requesting_email) {
            result.missing.push('requesting_email');
        } else if (!this.isValidEmail(parsedData.requesting_email)) {
            result.invalid.push('requesting_email');
        }

        // Calculate score
        const totalFields = this.requiredFields.requesting.length;
        const validFields = totalFields - result.missing.length - result.invalid.length;
        result.score = validFields / totalFields;

        // Determine quality
        result.quality = this.determineFieldQuality(result.score);

        return result;
    }

    /**
     * Validate scheduling information
     */
    validateSchedulingInfo(parsedData) {
        const result = {
            score: 0,
            missing: [],
            invalid: [],
            quality: 'poor'
        };

        // Check date range
        if (!parsedData.date_range || 
            (!parsedData.date_range.start_date && !parsedData.date_range.preferred_dates)) {
            result.missing.push('date_range');
        } else if (parsedData.date_range.start_date && !this.isValidDate(parsedData.date_range.start_date)) {
            result.invalid.push('date_range');
        }

        // Check location preferences
        if (!parsedData.location_preferences || parsedData.location_preferences.length === 0) {
            result.missing.push('location_preferences');
        }

        // Calculate score
        const totalFields = this.requiredFields.scheduling.length;
        const validFields = totalFields - result.missing.length - result.invalid.length;
        result.score = validFields / totalFields;

        // Determine quality
        result.quality = this.determineFieldQuality(result.score);

        return result;
    }

    /**
     * Validate contact information
     */
    validateContactInfo(parsedData) {
        const result = {
            score: 0,
            missing: [],
            invalid: [],
            quality: 'poor'
        };

        // Check email
        if (!parsedData.requesting_email) {
            result.missing.push('requesting_email');
        } else if (!this.isValidEmail(parsedData.requesting_email)) {
            result.invalid.push('requesting_email');
        }

        // Check phone (optional but preferred)
        if (parsedData.requesting_phone && !this.isValidPhone(parsedData.requesting_phone)) {
            result.invalid.push('requesting_phone');
        }

        // Calculate score (phone is optional)
        const totalFields = this.requiredFields.contact.length;
        const validFields = totalFields - result.missing.length - result.invalid.length;
        result.score = validFields / totalFields;

        // Determine quality
        result.quality = this.determineFieldQuality(result.score);

        return result;
    }

    /**
     * Calculate overall validation score
     */
    calculateOverallScore(categoryResults) {
        let totalScore = 0;
        let totalWeight = 0;

        // Weight each category based on importance
        const categoryWeights = {
            case: 0.15,
            deponent: 0.25,
            requesting: 0.25,
            scheduling: 0.20,
            contact: 0.15
        };

        for (const [category, weight] of Object.entries(categoryWeights)) {
            if (categoryResults[category]) {
                totalScore += categoryResults[category].score * weight;
                totalWeight += weight;
            }
        }

        return totalWeight > 0 ? totalScore / totalWeight : 0;
    }

    /**
     * Get missing fields from all categories
     */
    getMissingFields(categoryResults) {
        const missingFields = [];
        
        for (const category of Object.values(categoryResults)) {
            if (category.missing) {
                missingFields.push(...category.missing);
            }
        }

        return [...new Set(missingFields)]; // Remove duplicates
    }

    /**
     * Get invalid fields from parsed data
     */
    getInvalidFields(parsedData) {
        const invalidFields = [];

        // Check email addresses
        if (parsedData.extracted_emails) {
            for (const email of parsedData.extracted_emails) {
                if (!this.isValidEmail(email)) {
                    invalidFields.push(`invalid_email: ${email}`);
                }
            }
        }

        // Check phone numbers
        if (parsedData.extracted_phone_numbers) {
            for (const phone of parsedData.extracted_phone_numbers) {
                if (!this.isValidPhone(phone)) {
                    invalidFields.push(`invalid_phone: ${phone}`);
                }
            }
        }

        // Check case number
        if (parsedData.case_number && !this.isValidCaseNumber(parsedData.case_number)) {
            invalidFields.push('invalid_case_number');
        }

        return invalidFields;
    }

    /**
     * Generate recommendations based on validation results
     */
    generateRecommendations(missingFields, invalidFields, categoryResults) {
        const recommendations = [];

        // Recommendations for missing fields
        if (missingFields.includes('case_number')) {
            recommendations.push('Include the case number in a standard format (e.g., CV-2024-001234)');
        }

        if (missingFields.includes('deponent_name')) {
            recommendations.push('Specify the full name of the deponent');
        }

        if (missingFields.includes('requesting_attorney')) {
            recommendations.push('Include the name of the requesting attorney');
        }

        if (missingFields.includes('date_range')) {
            recommendations.push('Provide specific dates or date ranges for the deposition');
        }

        if (missingFields.includes('location_preferences')) {
            recommendations.push('Specify location preferences for the deposition');
        }

        // Recommendations for invalid fields
        if (invalidFields.some(field => field.includes('invalid_email'))) {
            recommendations.push('Verify email addresses are in correct format');
        }

        if (invalidFields.some(field => field.includes('invalid_phone'))) {
            recommendations.push('Verify phone numbers are in correct format');
        }

        if (invalidFields.includes('invalid_case_number')) {
            recommendations.push('Use standard case number format (e.g., CV-2024-001234)');
        }

        // Quality-based recommendations
        const lowQualityCategories = Object.entries(categoryResults)
            .filter(([_, result]) => result.quality === 'poor')
            .map(([category, _]) => category);

        if (lowQualityCategories.includes('deponent')) {
            recommendations.push('Provide more detailed deponent information including role and background');
        }

        if (lowQualityCategories.includes('scheduling')) {
            recommendations.push('Provide more specific scheduling information including time preferences');
        }

        // General recommendations
        if (recommendations.length === 0) {
            recommendations.push('Email contains all required information in good format');
        }

        return recommendations;
    }

    /**
     * Determine quality level based on score
     */
    determineQuality(score) {
        if (score >= 0.9) return 'excellent';
        if (score >= 0.8) return 'good';
        if (score >= 0.7) return 'fair';
        if (score >= 0.6) return 'poor';
        return 'very_poor';
    }

    /**
     * Determine field quality level
     */
    determineFieldQuality(score) {
        if (score >= 0.9) return 'excellent';
        if (score >= 0.8) return 'good';
        if (score >= 0.7) return 'fair';
        if (score >= 0.6) return 'poor';
        return 'very_poor';
    }

    /**
     * Validate email format
     */
    isValidEmail(email) {
        return this.validationRules.email.test(email);
    }

    /**
     * Validate phone number format
     */
    isValidPhone(phone) {
        return this.validationRules.phone.test(phone.replace(/[\s\-\(\)]/g, ''));
    }

    /**
     * Validate date format
     */
    isValidDate(date) {
        return this.validationRules.date.test(date);
    }

    /**
     * Validate case number format
     */
    isValidCaseNumber(caseNumber) {
        return this.validationRules.caseNumber.test(caseNumber);
    }

    /**
     * Get validation statistics
     */
    getValidationStats() {
        return {
            requiredFields: this.requiredFields,
            fieldWeights: this.fieldWeights,
            validationRules: Object.keys(this.validationRules)
        };
    }

    /**
     * Update validation rules
     */
    updateValidationRules(newRules) {
        this.validationRules = { ...this.validationRules, ...newRules };
        logger.info('Validation rules updated', { newRules: Object.keys(newRules) });
    }

    /**
     * Update field weights
     */
    updateFieldWeights(newWeights) {
        this.fieldWeights = { ...this.fieldWeights, ...newWeights };
        logger.info('Field weights updated', { newWeights: Object.keys(newWeights) });
    }
}

module.exports = EmailValidationService;
