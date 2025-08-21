# Naming Conventions

This document defines the naming conventions used throughout the DepoBot Framework project to ensure consistency and maintainability.

## File Naming Standards

### JavaScript Files

#### Classes and Services
- **PascalCase** for class files and service files
- Examples: `GeminiService.js`, `GmailService.js`, `DepositionRequest.js`

#### Utilities, Tests, and Scripts
- **kebab-case** for utility files, test files, and scripts
- Examples: `test-gemini-service.js`, `test-data-models.js`, `simple-db-test.js`

### Shell Scripts
- **kebab-case** for all shell scripts
- Examples: `setup.sh`, `cleanup-environment.sh`, `populate-approved-domains.sh`

### Documentation Files
- **kebab-case** for all documentation files
- Examples: `gmail-api-setup.md`, `gemini-ai-setup.md`, `api-credentials-setup-guide.md`

### Configuration Files
- **kebab-case** for configuration files
- Examples: `docker-compose.yml`, `package.json`, `.env`

### Database Files
- **kebab-case** for database-related files
- Examples: `01-init-depobot-db.sql`

## Directory Naming Standards

### Main Directories
- **kebab-case** for main project directories
- Examples: `n8n-workflows/`, `database/`, `backups/`

### Component Directories
- **kebab-case** for component-specific directories
- Examples: `scripts/`, `services/`, `models/`, `config/`

## Code Naming Standards

### JavaScript Variables and Functions
- **camelCase** for variables, functions, and methods
- Examples: `emailData`, `parseDepositionEmail()`, `isInitialized`

### JavaScript Classes
- **PascalCase** for class names
- Examples: `GmailService`, `DepositionRequest`, `ApprovedDomain`

### Constants
- **UPPER_SNAKE_CASE** for constants
- Examples: `MAX_TOKENS`, `DEFAULT_TEMPERATURE`, `API_ENDPOINT`

### Environment Variables
- **UPPER_SNAKE_CASE** for environment variables
- Examples: `GEMINI_API_KEY`, `DB_POSTGRESDB_HOST`, `N8N_PORT`

## Database Naming Standards

### Tables
- **snake_case** for database tables
- Examples: `deposition_requests`, `approved_domains`, `scheduling_ledger`

### Columns
- **snake_case** for database columns
- Examples: `request_id`, `deponent_name`, `created_at`

### Indexes
- **snake_case** for database indexes
- Examples: `idx_deposition_requests_status`, `idx_participants_deposition_id`

## API Naming Standards

### Endpoints
- **kebab-case** for API endpoints
- Examples: `/api/deposition-requests`, `/api/participants`, `/api/health-check`

### Request/Response Objects
- **camelCase** for JSON request/response objects
- Examples: `depositionRequest`, `participantData`, `validationResult`

## Logging Standards

### Log Levels
- **lowercase** for log levels
- Examples: `info`, `error`, `warn`, `debug`

### Log Messages
- **Sentence case** for log messages
- Examples: "Email parsing completed", "Failed to initialize service"

### Log Context
- **camelCase** for log context keys
- Examples: `emailId`, `operation`, `duration`

## Git Standards

### Branches
- **kebab-case** for branch names
- Examples: `feature/email-parsing`, `bugfix/gmail-auth`, `hotfix/critical-error`

### Commits
- **Conventional Commits** format
- Examples: `feat: add Gemini AI integration`, `fix: resolve database connection issue`

## Examples of Correct vs Incorrect Naming

### ✅ Correct
```
services/GeminiService.js
scripts/test-gemini-service.js
docs/gemini-ai-setup.md
scripts/cleanup-environment.sh
database/01-init-depobot-db.sql
```

### ❌ Incorrect
```
services/geminiService.js
scripts/test_gemini_service.js
docs/gemini_ai_setup.md
scripts/cleanup_environment.sh
database/01_init_depobot_db.sql
```

## Migration Notes

The project has been standardized to follow these conventions. Previously, some files used inconsistent naming:

- `cleanup_environment.sh` → `cleanup-environment.sh`
- `depo_bot_database_verification.sh` → `depo-bot-database-verification.sh`
- `depo_bot_database_setup.sh` → `depo-bot-database-setup.sh`
- `api_credentials_setup_guide.md` → `api-credentials-setup-guide.md`

## Enforcement

When contributing to the project:

1. Follow these naming conventions for all new files
2. Update existing files to match these conventions when modifying them
3. Use consistent naming within each file
4. Reference this document when in doubt about naming decisions

## Benefits

Following these naming conventions provides:

- **Consistency**: All files follow predictable patterns
- **Readability**: Clear distinction between different types of files
- **Maintainability**: Easier to locate and understand files
- **Professionalism**: Industry-standard practices
- **Scalability**: Consistent patterns as the project grows
