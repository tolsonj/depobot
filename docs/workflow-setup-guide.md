# n8n Workflow Setup Guide

This guide provides comprehensive instructions for importing and configuring the DepoBot n8n workflows.

## Overview

The DepoBot framework includes 7 pre-built n8n workflows that automate the complete deposition scheduling process. These workflows are stored as JSON files in the `n8n-workflows/` directory and must be imported into your n8n instance.

## Available Workflows

| Workflow File | Purpose | Trigger Type |
|---------------|---------|--------------|
| `deposition-request-initiation.json` | Monitors Gmail and processes new deposition requests | Email Trigger |
| `participant-identification.json` | Extracts and validates participant information | Webhook/Manual |
| `progress-synthesis-update.json` | Tracks consensus and sends status updates | Webhook/Schedule |
| `automated-follow-up.json` | Sends automated reminders to non-responsive participants | Schedule Trigger |
| `final-agreement-confirmation.json` | Handles final confirmation when consensus is reached | Webhook/Manual |
| `case-archival.json` | Archives completed depositions after scheduled date | Schedule Trigger |
| `scheduling-ledger-update.json` | Maintains audit trail of all scheduling activities | Multiple Triggers |

## Import Methods

### Method 1: Automated Import (Recommended)

The automated import script handles all workflows at once and provides detailed feedback.

#### Prerequisites

1. **Ensure n8n is running:**
   ```bash
   docker-compose up -d
   ```

2. **Generate n8n API Key:**
   - Open n8n at http://localhost:5678
   - Go to Settings → API Keys
   - Click "Create API Key"
   - Copy the generated key

3. **Add API Key to Environment:**
   ```bash
   # Add to your .env file
   N8N_API_KEY=your-generated-api-key-here
   ```

#### Run Import Script

```bash
# Make the script executable (if not already)
chmod +x scripts/import-workflows.sh

# Run the import
./scripts/import-workflows.sh
```

#### Script Features

- ✅ Validates n8n connectivity
- ✅ Checks JSON file validity
- ✅ Imports all workflows automatically
- ✅ Provides detailed success/failure feedback
- ✅ Lists imported workflows with IDs
- ✅ Handles errors gracefully

### Method 2: Manual Import

If you prefer manual control or the automated script fails:

#### Step-by-Step Process

1. **Access n8n Interface:**
   - Open browser to http://localhost:5678
   - Login with credentials: `jtolson@mytechconcepts.com` / `3201Bigdaddy!`

2. **Import Each Workflow:**
   - Click the **"+" button** to create a new workflow
   - Click the **three dots menu (⋯)** in the top right corner
   - Select **"Import from File"**
   - Navigate to the `n8n-workflows/` directory
   - Select a JSON file (start with `deposition-request-initiation.json`)
   - Review the imported workflow
   - Click **"Save"** to save the workflow

3. **Repeat for All Workflows:**
   Import in this recommended order:
   1. `deposition-request-initiation.json`
   2. `participant-identification.json`
   3. `scheduling-ledger-update.json`
   4. `progress-synthesis-update.json`
   5. `automated-follow-up.json`
   6. `final-agreement-confirmation.json`
   7. `case-archival.json`

## Post-Import Configuration

### 1. Verify Import Success

After importing (either method):

1. Go to the workflows page: http://localhost:5678/workflows
2. Verify all 7 DepoBot workflows are listed
3. Each workflow should show as "Inactive" initially
4. Click on each workflow to review the nodes and connections

### 2. Configure Credentials

Before activating workflows, ensure all credentials are configured:

```bash
# Run the credential configuration script
./scripts/configure-n8n.sh
```

This script configures:
- Gmail OAuth2 API credentials
- Gemini AI API key
- Database connection settings

### 3. Validate Environment Variables

Ensure your `.env` file contains all required variables:

```bash
# Gmail API Configuration
GMAIL_API_CLIENT_ID=your-client-id
GMAIL_API_CLIENT_SECRET=your-client-secret
GMAIL_API_REFRESH_TOKEN=your-refresh-token
GMAIL_MONITORED_ACCOUNT=your-email@domain.com

# Gemini AI Configuration
GEMINI_API_KEY=your-gemini-api-key

# n8n Configuration
N8N_API_KEY=your-n8n-api-key

# Database Configuration
DB_POSTGRESDB_DATABASE=n8n
DB_POSTGRESDB_USER=n8n
DB_POSTGRESDB_PASSWORD=n8n
DEPOBOT_DB_DATABASE=depobot
DEPOBOT_DB_USER=depobot
DEPOBOT_DB_PASSWORD=depobot_password
```

## Workflow Activation

### Activation Order

Activate workflows in this specific order to ensure proper dependencies:

1. **First**: `scheduling-ledger-update.json` (audit trail)
2. **Second**: `deposition-request-initiation.json` (primary trigger)
3. **Third**: `participant-identification.json`
4. **Fourth**: `progress-synthesis-update.json`
5. **Fifth**: `automated-follow-up.json`
6. **Sixth**: `final-agreement-confirmation.json`
7. **Last**: `case-archival.json`

### Activation Process

For each workflow:
1. Open the workflow in n8n
2. Review all nodes for configuration errors
3. Test individual nodes if needed
4. Click the **"Active"** toggle in the top right
5. Monitor the execution log for any errors

## Troubleshooting

### Common Import Issues

#### Workflows Not Appearing
- **Cause**: Browser cache or session issues
- **Solution**: Clear browser cache, refresh page, re-login

#### Import Script Fails
- **Cause**: Missing API key or n8n not running
- **Solution**: 
  ```bash
  # Check n8n status
  docker-compose ps
  
  # Verify API key in .env
  grep N8N_API_KEY .env
  
  # Test n8n connectivity
  curl -s http://localhost:5678/health
  ```

#### JSON Validation Errors
- **Cause**: Corrupted workflow files
- **Solution**: Re-download workflow files from repository

### Common Activation Issues

#### Credential Errors
- **Cause**: Missing or invalid API credentials
- **Solution**: 
  ```bash
  # Reconfigure credentials
  ./scripts/configure-n8n.sh
  
  # Test Gmail connection
  node scripts/BasicGmailTest.js
  ```

#### Node Configuration Errors
- **Cause**: Missing environment variables
- **Solution**: Review and update `.env` file with all required variables

#### Database Connection Errors
- **Cause**: Database not initialized or wrong credentials
- **Solution**: 
  ```bash
  # Verify database setup
  ./scripts/verify-database.sh
  
  # Fix permissions if needed
  ./scripts/fix-depobot-permissions.sh
  ```

## Workflow Monitoring

### Execution Logs

Monitor workflow execution:
1. Go to n8n → Executions
2. Review successful and failed executions
3. Check execution details for debugging

### Performance Monitoring

Key metrics to monitor:
- Email processing time
- AI parsing accuracy
- Database operation performance
- Error rates and types

### Maintenance Tasks

Regular maintenance:
- Review execution logs weekly
- Update credentials before expiration
- Monitor database storage usage
- Test backup and restore procedures

## Advanced Configuration

### Custom Modifications

When modifying workflows:
1. **Always backup** existing workflows first
2. **Test changes** in development environment
3. **Document modifications** for future reference
4. **Update version numbers** in workflow metadata

### Environment-Specific Settings

For different environments (dev/staging/prod):
- Use environment-specific `.env` files
- Adjust polling intervals and timeouts
- Configure appropriate logging levels
- Set up monitoring and alerting

### Integration with External Systems

The workflows can be extended to integrate with:
- Calendar systems (Google Calendar, Outlook)
- Document management systems
- Legal case management software
- Video conferencing platforms

## Support and Resources

### Documentation
- [n8n Official Documentation](https://docs.n8n.io/)
- [DepoBot Technical Architecture Guide](../TECHNICAL_ARCHITECTURE_GUIDE.md)
- [API Credentials Setup Guide](api-credentials-setup-guide.md)

### Troubleshooting Scripts
- `scripts/test-gmail-service.js` - Test Gmail API connectivity
- `scripts/test-gemini-service.js` - Test Gemini AI integration
- `scripts/verify-database.sh` - Verify database setup
- `scripts/monitoring-dashboard.js` - System health monitoring

### Getting Help

If you encounter issues:
1. Check the troubleshooting section above
2. Review n8n execution logs
3. Run relevant test scripts
4. Check environment variable configuration
5. Verify all prerequisites are met

Remember: The workflows are designed to work together as a complete system. Ensure all workflows are properly imported and configured before activating the system for production use.
