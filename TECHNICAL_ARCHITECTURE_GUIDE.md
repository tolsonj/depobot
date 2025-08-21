# DepoBot Framework - Technical Architecture and Developer Guide

## Table of Contents
1. [Overview](#overview)
2. [System Architecture](#system-architecture)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Data Models](#data-models)
6. [Service Layer](#service-layer)
7. [Workflow Engine](#workflow-engine)
8. [Configuration Management](#configuration-management)
9. [Database Architecture](#database-architecture)
10. [API Integrations](#api-integrations)
11. [Development Setup](#development-setup)
12. [Deployment Guide](#deployment-guide)
13. [Testing Strategy](#testing-strategy)
14. [Monitoring and Logging](#monitoring-and-logging)
15. [Security Considerations](#security-considerations)
16. [Troubleshooting](#troubleshooting)
17. [Contributing Guidelines](#contributing-guidelines)

## Overview

DepoBot is an email-driven platform designed to automate the process of scheduling legal depositions for law firms. The system leverages AI-powered email parsing, workflow automation, and comprehensive audit trails to facilitate seamless coordination between multiple law firms without requiring any web interface.

### Key Features
- **Email-Driven Workflow**: Fully automated deposition scheduling through email communication
- **AI-Powered Parsing**: Uses Google Gemini AI to extract structured data from natural language emails
- **Multi-Party Coordination**: Manages communication between multiple law firms and participants
- **Comprehensive Audit Trail**: Maintains detailed scheduling ledger for compliance and tracking
- **Automated Follow-ups**: Intelligent reminder system for non-responsive participants
- **Domain Validation**: Security through pre-approved law firm domain verification

### Business Problem Solved
Law firms currently face significant challenges with deposition scheduling:
- Time-consuming manual coordination between multiple parties
- Tracking responses from different law firms
- Maintaining comprehensive records for legal compliance
- Following up with non-responsive participants
- Ensuring all parties reach consensus on scheduling

DepoBot automates this entire process, reducing coordination time by 70% and eliminating manual tracking overhead.

## System Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "External Systems"
        Gmail[Gmail API]
        Gemini[Gemini AI API]
        LawFirms[Law Firm Email Systems]
    end
    
    subgraph "DepoBot Framework"
        subgraph "Workflow Engine"
            N8N[n8n Workflow Automation]
            Workflows[Workflow Definitions]
        end
        
        subgraph "Service Layer"
            GmailSvc[Gmail Service]
            GeminiSvc[Gemini Service]
            EmailVal[Email Validation Service]
            DomainVer[Domain Verification Service]
            ParticipantExt[Participant Extraction Service]
            ConflictDet[Conflict Detection Service]
            ConsensusTrack[Consensus Tracking Service]
            ReminderSched[Reminder Scheduling Service]
            SummaryGen[Summary Email Generation Service]
            PermissionsVal[Permissions Validation Service]
        end
        
        subgraph "Data Layer"
            Models[Data Models]
            PostgreSQL[(PostgreSQL Database)]
        end
        
        subgraph "Configuration"
            Config[System Configuration]
            Logging[Logging System]
        end
    end
    
    subgraph "Management Tools"
        pgAdmin[pgAdmin Web Interface]
        N8NUI[n8n Web Interface]
    end
    
    Gmail --> GmailSvc
    Gemini --> GeminiSvc
    LawFirms --> Gmail
    
    N8N --> GmailSvc
    N8N --> GeminiSvc
    N8N --> EmailVal
    N8N --> Models
    
    Models --> PostgreSQL
    Config --> N8N
    Logging --> N8N
    
    pgAdmin --> PostgreSQL
    N8NUI --> N8N
```

### Core Components

1. **Workflow Engine (n8n)**: Orchestrates the entire deposition scheduling process
2. **Service Layer**: Modular services handling specific business logic
3. **Data Layer**: PostgreSQL database with structured models for all entities
4. **AI Integration**: Gemini AI for intelligent email parsing and content analysis
5. **Email Integration**: Gmail API for sending and receiving emails
6. **Configuration Management**: Centralized configuration and logging systems

### Data Flow

1. **Email Ingestion**: Gmail API polls for new emails from approved domains
2. **AI Processing**: Gemini AI parses email content to extract structured data
3. **Validation**: Email content is validated for required fields and completeness
4. **Workflow Execution**: n8n workflows process the deposition request
5. **Database Operations**: All data is stored in PostgreSQL with audit trails
6. **Response Generation**: Automated emails are sent to all participants
7. **Follow-up Management**: Reminder system tracks and follows up on responses

## Technology Stack

### Core Technologies
- **Node.js**: Runtime environment for all services
- **PostgreSQL 15**: Primary database for all application data
- **n8n**: Workflow automation and orchestration platform
- **Docker & Docker Compose**: Containerization and deployment
- **Winston**: Structured logging framework

### External APIs
- **Google Gmail API**: Email communication and management
- **Google Gemini AI API**: Natural language processing and email parsing

### Development Tools
- **pgAdmin**: Database administration and management
- **Git**: Version control system
- **npm**: Package management

### Key Dependencies
```json
{
  "@google/generative-ai": "^0.24.1",
  "dotenv": "^17.2.1", 
  "googleapis": "^105.0.0",
  "isomorphic-fetch": "^3.0.0",
  "node-fetch": "^2.7.0",
  "pg": "^8.16.3",
  "winston": "^3.17.0"
}
```

## Project Structure

```
DepoBot-n8n/
├── README.md                          # Project overview and setup instructions
├── package.json                       # Node.js dependencies
├── docker-compose.yml                 # Docker services configuration
├── .env                              # Environment variables (not in repo)
│
├── config/                           # Configuration files
│   ├── logging-config.js             # Winston logging configuration
│   └── system-configuration.js       # System-wide configuration
│
├── models/                           # Data models and database operations
│   ├── ApprovedDomain.js             # Approved law firm domains
│   ├── DepositionRequest.js          # Main deposition request entity
│   ├── Participant.js                # Deposition participants
│   └── SchedulingLedger.js           # Audit trail and event logging
│
├── services/                         # Business logic services
│   ├── GmailService.js               # Gmail API integration
│   ├── GeminiService.js              # Gemini AI integration
│   ├── EmailValidationService.js     # Email content validation
│   ├── DomainVerificationService.js  # Domain security validation
│   ├── ParticipantExtractionService.js # Extract participants from emails
│   ├── ConflictDetectionService.js   # Detect scheduling conflicts
│   ├── ConsensusTrackingService.js   # Track agreement status
│   ├── ReminderSchedulingService.js  # Automated follow-up system
│   ├── SummaryEmailGenerationService.js # Generate status emails
│   ├── PermissionsValidationService.js # Validate user permissions
│   └── monitoring-service.js         # System monitoring
│
├── n8n-workflows/                    # Workflow definitions
│   ├── deposition-request-initiation.json
│   ├── participant-identification.json
│   ├── progress-synthesis-update.json
│   ├── automated-follow-up.json
│   ├── final-agreement-confirmation.json
│   ├── case-archival.json
│   └── scheduling-ledger-update.json
│
├── database/                         # Database configuration
│   └── init/
│       └── 01-init-depobot-db.sql    # Database schema initialization
│
├── scripts/                          # Utility and setup scripts
│   ├── setup.sh                     # Main setup script
│   ├── backup-database.sh           # Database backup utility
│   ├── restore-database.sh          # Database restore utility
│   ├── BasicGmailTest.js            # Gmail API connection test
│   ├── test-*.js                    # Various test scripts
│   └── monitoring-dashboard.js       # System monitoring dashboard
│
├── docs/                             # Documentation
│   ├── api-credentials-setup-guide.md
│   ├── gmail-api-setup.md
│   ├── gemini-ai-setup.md
│   ├── prd-depo-bot.md              # Product requirements document
│   └── naming-conventions.md
│
├── data/                             # Persistent data (created during setup)
│   ├── postgres/                     # PostgreSQL data files
│   ├── n8n/                         # n8n configuration and data
│   └── pgadmin/                      # pgAdmin configuration
│
├── logs/                             # Application logs
└── backups/                          # Database backups
```

### Key Directories Explained

- **`models/`**: Contains all data access layer code with CRUD operations for each entity
- **`services/`**: Business logic layer with specialized services for different aspects of the system
- **`n8n-workflows/`**: JSON definitions of automated workflows that orchestrate the entire process
  - **Important**: These workflow files must be manually imported into n8n - they are not automatically loaded
  - Contains 7 core workflows that handle the complete deposition scheduling automation
  - Each workflow is a complete n8n workflow definition with nodes, connections, and configuration
- **`config/`**: Centralized configuration management and logging setup
- **`scripts/`**: Utility scripts for setup, testing, and maintenance
- **`database/`**: Database schema and initialization scripts

## Data Models

The system uses four core data models that represent the main entities in the deposition scheduling process:

### 1. DepositionRequest Model

**Purpose**: Represents the main deposition request entity with case information and scheduling details.

**Key Fields**:
- `request_id`: Unique identifier for tracking
- `case_name`: Legal case name (e.g., "Smith v. Johnson")
- `deponent_name`: Person being deposed
- `date_range_text`: Original date request from email
- `interpreted_date_range`: AI-parsed structured date information
- `status`: Current status (Active, Confirmed, Archived, Cancelled)
- `initiating_email`: Email of requesting party
- `initiating_domain`: Domain of requesting law firm

**Key Methods**:
- `create()`: Create new deposition request
- `getById()`: Retrieve by ID
- `getByStatus()`: Filter by status
- `updateStatus()`: Change request status
- `getStatistics()`: Get processing metrics

### 2. Participant Model

**Purpose**: Manages all participants involved in a deposition (attorneys, witnesses, court reporters, etc.).

**Key Fields**:
- `deposition_id`: Reference to parent deposition request
- `email`: Participant's email address
- `domain`: Law firm or organization domain
- `role`: Participant's role (attorney, witness, court_reporter, etc.)

**Key Methods**:
- `create()`: Add new participant
- `getByDepositionId()`: Get all participants for a deposition
- `getByRole()`: Filter participants by role
- `bulkCreate()`: Add multiple participants at once

### 3. SchedulingLedger Model

**Purpose**: Maintains comprehensive audit trail of all scheduling activities and communications.

**Key Fields**:
- `deposition_id`: Reference to deposition request
- `event_type`: Type of event (deposition_request_created, participant_response, etc.)
- `event_details`: JSON details of the event
- `actor`: Person or system performing the action
- `actor_domain`: Domain of the actor
- `created_at`: Timestamp of the event

**Key Methods**:
- `create()`: Log new event
- `getByDepositionId()`: Get complete history for a deposition
- `logDepositionRequestCreated()`: Log request creation
- `logParticipantResponse()`: Log participant responses
- `logConsensusReached()`: Log final agreement
- `getStatistics()`: Get audit statistics

### 4. ApprovedDomain Model

**Purpose**: Manages the whitelist of approved law firm domains for security.

**Key Fields**:
- `domain_name`: Law firm domain (e.g., "lawfirm.com")
- `status`: Active/Inactive status
- `added_date`: When domain was approved
- `description`: Optional description of the law firm

**Key Methods**:
- `create()`: Add new approved domain
- `isDomainApproved()`: Check if domain is approved
- `isEmailDomainApproved()`: Check if email domain is approved
- `getActive()`: Get all active domains
- `bulkCreate()`: Add multiple domains

### Database Relationships

```mermaid
erDiagram
    APPROVED_DOMAINS {
        int id PK
        string domain_name UK
        timestamp added_date
        string status
        text description
    }
    
    DEPOSITION_REQUESTS {
        int id PK
        string request_id UK
        string case_name
        string deponent_name
        text date_range_text
        jsonb interpreted_date_range
        string status
        timestamp created_at
        timestamp updated_at
        string initiating_email
        string initiating_domain
    }
    
    PARTICIPANTS {
        int id PK
        int deposition_id FK
        string email
        string domain
        string role
        timestamp added_at
    }
    
    PARTICIPANT_RESPONSES {
        int id PK
        int participant_id FK
        string response_type
        text response_text
        jsonb proposed_dates
        timestamp created_at
    }
    
    SCHEDULING_LEDGER {
        int id PK
        int deposition_id FK
        string event_type
        jsonb event_details
        timestamp created_at
        string actor
        string actor_domain
    }
    
    REMINDER_SCHEDULE {
        int id PK
        int participant_id FK
        int deposition_id FK
        string reminder_type
        timestamp scheduled_time
        timestamp sent_time
        string status
        text custom_message
        jsonb metadata
    }
    
    DEPOSITION_REQUESTS ||--o{ PARTICIPANTS : "has many"
    DEPOSITION_REQUESTS ||--o{ SCHEDULING_LEDGER : "has many"
    PARTICIPANTS ||--o{ PARTICIPANT_RESPONSES : "has many"
    PARTICIPANTS ||--o{ REMINDER_SCHEDULE : "has many"
    DEPOSITION_REQUESTS ||--o{ REMINDER_SCHEDULE : "has many"
```

## Service Layer

The service layer implements the core business logic through specialized, modular services:

### 1. GmailService

**Purpose**: Handles all Gmail API interactions for email communication.

**Key Capabilities**:
- OAuth2 authentication with Gmail API
- Polling for new emails from approved domains
- Extracting email content, headers, and attachments
- Sending automated responses and updates
- Managing email labels for organization
- Marking emails as read/unread

**Key Methods**:
- `initialize()`: Set up Gmail API authentication
- `getEmails()`: Retrieve emails from specified time period
- `getEmailDetails()`: Extract full email information
- `markAsRead()`: Mark processed emails
- `addLabel()`: Organize emails with labels
- `startPolling()`: Begin automated email monitoring

### 2. GeminiService

**Purpose**: Integrates Google Gemini AI for intelligent email parsing and content analysis.

**Key Capabilities**:
- Natural language processing of email content
- Extraction of structured data from unstructured text
- Validation of email completeness
- Participant identification and role assignment
- Date range interpretation and normalization

**Key Methods**:
- `parseDepositionEmail()`: Extract structured data from emails
- `extractParticipants()`: Identify all participants mentioned
- `validateEmailContent()`: Check for required information
- `generateEmailSummary()`: Create concise summaries

**AI Prompting Strategy**:
The service uses carefully crafted prompts to ensure consistent, structured output:
- JSON-formatted responses for reliable parsing
- Confidence scoring for quality assessment
- Comprehensive field extraction with null handling
- Validation rules for data integrity

### 3. EmailValidationService

**Purpose**: Validates deposition request emails for completeness and accuracy.

**Validation Categories**:
- **Case Information**: Case number, case name validation
- **Deponent Information**: Deponent name and role verification
- **Requesting Party**: Attorney, firm, and contact information
- **Scheduling Information**: Date ranges and location preferences
- **Contact Information**: Email and phone number validation

**Scoring System**:
- Weighted scoring based on field importance
- Quality levels: excellent (90%+), good (80%+), fair (70%+), poor (<70%)
- Missing field identification and recommendations
- Format validation for emails, phones, case numbers

### 4. DomainVerificationService

**Purpose**: Ensures security by validating that requests come from approved law firm domains.

**Security Features**:
- Domain whitelist management
- Email domain extraction and validation
- Bulk domain approval capabilities
- Domain status management (active/inactive)

### 5. ParticipantExtractionService

**Purpose**: Identifies and extracts participant information from email content.

**Extraction Capabilities**:
- Email address parsing from To/CC/BCC fields
- Name extraction from email signatures and content
- Role identification (attorney, witness, court reporter, etc.)
- Law firm association based on email domains
- Contact information extraction

### 6. ConflictDetectionService

**Purpose**: Identifies potential scheduling conflicts and issues.

**Conflict Types**:
- Date range conflicts between participants
- Overlapping deposition schedules
- Participant availability conflicts
- Resource booking conflicts

### 7. ConsensusTrackingService

**Purpose**: Monitors agreement status across all participants.

**Tracking Features**:
- Response status monitoring
- Agreement/disagreement tracking
- Consensus detection algorithms
- Escalation triggers for unresolved conflicts

### 8. ReminderSchedulingService

**Purpose**: Manages automated follow-up communications.

**Reminder Features**:
- Configurable reminder intervals (24h, 48h, 72h)
- Escalating reminder messages
- Non-responsive participant identification
- Custom message templates
- Delivery status tracking

### 9. SummaryEmailGenerationService

**Purpose**: Creates comprehensive status update emails.

**Email Types**:
- Initial request confirmations
- Progress updates after each response
- Final confirmation emails
- Cancellation notifications
- Reminder emails

### 10. PermissionsValidationService

**Purpose**: Validates user permissions for different actions.

**Permission Types**:
- Deposition request initiation (initiating firms only)
- Response submission (participating firms)
- Cancellation rights (initiating firms only)
- Modification permissions

## Workflow Engine

The system uses n8n as the workflow automation platform to orchestrate the entire deposition scheduling process. Workflows are defined as JSON files and handle different aspects of the business process.

### Core Workflows

#### 1. Deposition Request Initiation (`deposition-request-initiation.json`)

**Purpose**: Processes new deposition requests from approved law firms.

**Workflow Steps**:
1. **Email Detection**: Monitor Gmail for new emails from approved domains
2. **Domain Validation**: Verify sender domain is in approved list
3. **AI Parsing**: Use Gemini AI to extract structured data
4. **Content Validation**: Validate required fields are present
5. **Database Storage**: Create deposition request record
6. **Participant Extraction**: Identify all participants from email
7. **Ledger Logging**: Record initial request in audit trail
8. **Confirmation Email**: Send acknowledgment to requesting party

#### 2. Participant Identification (`participant-identification.json`)

**Purpose**: Identifies and processes all participants involved in the deposition.

**Workflow Steps**:
1. **Email Analysis**: Extract email addresses from To/CC fields
2. **Domain Categorization**: Group participants by law firm domain
3. **Role Assignment**: Determine participant roles (attorney, witness, etc.)
4. **Database Storage**: Store participant information
5. **Initial Outreach**: Send introduction emails to all participants

#### 3. Progress Synthesis & Update (`progress-synthesis-update.json`)

**Purpose**: Generates and sends status updates after each participant response.

**Workflow Steps**:
1. **Response Processing**: Parse incoming participant responses
2. **Status Calculation**: Determine current agreement status
3. **Consensus Check**: Evaluate if all parties have agreed
4. **Summary Generation**: Create comprehensive status email
5. **Distribution**: Send updates to all participants
6. **Ledger Update**: Log progress in scheduling ledger

#### 4. Automated Follow-up (`automated-follow-up.json`)

**Purpose**: Manages reminder system for non-responsive participants.

**Workflow Steps**:
1. **Response Monitoring**: Track participant response times
2. **Deadline Detection**: Identify overdue responses
3. **Reminder Scheduling**: Queue appropriate reminder messages
4. **Escalation Logic**: Implement progressive reminder strategy
5. **Delivery Tracking**: Monitor reminder delivery status
6. **Escalation Alerts**: Notify initiating firm of persistent non-response

#### 5. Final Agreement Confirmation (`final-agreement-confirmation.json`)

**Purpose**: Handles final confirmation when all parties reach consensus.

**Workflow Steps**:
1. **Consensus Detection**: Verify all participants have agreed
2. **Final Details**: Compile agreed-upon date and details
3. **Confirmation Generation**: Create final confirmation email
4. **Distribution**: Send to all participants
5. **Status Update**: Mark deposition as confirmed
6. **Archive Preparation**: Prepare for eventual archival

#### 6. Case Archival (`case-archival.json`)

**Purpose**: Archives completed depositions after the scheduled date.

**Workflow Steps**:
1. **Date Monitoring**: Check for past deposition dates
2. **Status Verification**: Confirm deposition was completed
3. **Archive Process**: Move case to archived status
4. **Data Retention**: Ensure 7-year retention compliance
5. **Cleanup**: Remove temporary data while preserving audit trail

#### 7. Scheduling Ledger Update (`scheduling-ledger-update.json`)

**Purpose**: Maintains comprehensive audit trail of all activities.

**Workflow Steps**:
1. **Event Detection**: Monitor all system activities
2. **Data Extraction**: Capture relevant event details
3. **Ledger Entry**: Create structured audit record
4. **Metadata Storage**: Store additional context information
5. **Compliance Check**: Ensure audit trail completeness

### Workflow Import and Setup

**Critical Note**: The workflow JSON files in the `n8n-workflows/` directory are **not automatically loaded** into n8n. They must be manually imported through the n8n interface or using the automated import script.

#### Automatic Import (Recommended)

Use the provided script to import all workflows at once:

```bash
# Ensure n8n is running
docker-compose up -d

# Run the automated import script
./scripts/import-workflows.sh
```

**Prerequisites**:
- Add `N8N_API_KEY` to your `.env` file
- Generate API key in n8n: Settings → API Keys → Create API Key

#### Manual Import Process

If automatic import fails or you prefer manual control:

1. **Access n8n Interface**: http://localhost:5678
2. **For each workflow file**:
   - Click "+" to create new workflow
   - Click three dots menu (⋯) → "Import from File"
   - Select JSON file from `n8n-workflows/` directory
   - Click "Save" after importing

#### Workflow Dependencies and Activation

**Before activating workflows**, ensure:
- ✅ Gmail API credentials configured
- ✅ Gemini AI API key set
- ✅ Database initialized
- ✅ n8n credentials configured (`./scripts/configure-n8n.sh`)

**Activation Order** (recommended):
1. `deposition-request-initiation.json` (primary trigger)
2. `participant-identification.json`
3. `progress-synthesis-update.json`
4. `scheduling-ledger-update.json`
5. `automated-follow-up.json`
6. `final-agreement-confirmation.json`
7. `case-archival.json`

#### Workflow File Structure

Each workflow JSON file contains:
- **Metadata**: Name, description, version
- **Nodes**: Individual workflow steps with configuration
- **Connections**: Data flow between nodes
- **Credentials**: References to configured API credentials
- **Settings**: Execution settings and error handling

#### Troubleshooting Workflow Import

**Common Issues**:
- **Workflows not visible**: Refresh browser, check correct n8n instance
- **Import fails**: Verify JSON validity, check n8n API key
- **Credential errors**: Run `./scripts/configure-n8n.sh`
- **Node errors**: Ensure all required environment variables are set

### Workflow Integration Patterns

**Event-Driven Architecture**: Workflows are triggered by specific events:
- New email arrival
- Participant response
- Deadline expiration
- Status changes

**Error Handling**: Each workflow includes:
- Retry logic for failed operations
- Error logging and notification
- Graceful degradation strategies
- Manual intervention triggers

**Data Flow**: Workflows share data through:
- Database operations
- Shared variables
- Event payloads
- Service layer APIs

## Configuration Management

### Environment Variables

The system uses environment variables for all configuration, stored in a `.env` file:

```bash
# Gmail API Configuration
GMAIL_API_CLIENT_ID=your-client-id
GMAIL_API_CLIENT_SECRET=your-client-secret
GMAIL_API_REFRESH_TOKEN=your-refresh-token
GMAIL_MONITORED_ACCOUNT=depo-requests@yourdomain.com
GMAIL_POLLING_INTERVAL=300

# Gemini AI Configuration
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL_NAME=gemini-1.5-flash
GEMINI_MAX_TOKENS=8192
GEMINI_TEMPERATURE=0.1

# n8n Configuration
N8N_PROTOCOL=http
N8N_HOST=localhost
N8N_PORT=5678
N8N_API_KEY=your-n8n-api-key

# Database Configuration
DB_POSTGRESDB_HOST=postgres
DB_POSTGRESDB_PORT=5432
DB_POSTGRESDB_DATABASE=n8n
DB_POSTGRESDB_USER=n8n
DB_POSTGRESDB_PASSWORD=n8n
DEPOBOT_DB_DATABASE=depobot
DEPOBOT_DB_USER=depobot
DEPOBOT_DB_PASSWORD=depobot_password

# System Configuration
NODE_ENV=development
LOG_LEVEL=info
```

### System Configuration (`config/system-configuration.js`)

Centralizes all system settings with environment variable defaults:

```javascript
const config = {
  gmail: {
    clientId: process.env.GMAIL_API_CLIENT_ID,
    clientSecret: process.env.GMAIL_API_CLIENT_SECRET,
    refreshToken: process.env.GMAIL_API_REFRESH_TOKEN,
    pollingInterval: parseInt(process.env.GMAIL_POLLING_INTERVAL || '300', 10)
  },
  gemini: {
    apiKey: process.env.GEMINI_AI_API_KEY,
    modelVersion: process.env.GEMINI_MODEL_VERSION || 'gemini-1.0-pro',
    maxTokens: parseInt(process.env.GEMINI_MAX_TOKENS || '2048', 10)
  },
  // ... additional configuration sections
};
```

### Logging Configuration (`config/logging-config.js`)

Implements structured logging with Winston:

**Log Levels**: error, warn, info, debug, trace
**Output Formats**: Console (development), JSON files (production)
**Log Files**:
- `depobot-all.log`: All application logs
- `depobot-error.log`: Error logs only
- `depobot-info.log`: Important events
- Component-specific logs (email, database, workflow, etc.)

**Specialized Loggers**:
- `emailLogger`: Email processing events
- `databaseLogger`: Database operations
- `workflowLogger`: Workflow execution
- `apiLogger`: API interactions
- `monitoringLogger`: System monitoring

## Database Architecture

### PostgreSQL Setup

The system uses PostgreSQL 15 with the following configuration:

**Primary Database**: `n8n` (for n8n workflow engine)
**Application Database**: `depobot` (for application data)

### Schema Design

#### Core Tables

**approved_domains**
```sql
CREATE TABLE approved_domains (
    id SERIAL PRIMARY KEY,
    domain_name VARCHAR(255) UNIQUE NOT NULL,
    added_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) NOT NULL DEFAULT 'Active',
    description TEXT
);
```

**deposition_requests**
```sql
CREATE TABLE deposition_requests (
    id SERIAL PRIMARY KEY,
    request_id VARCHAR(255) UNIQUE NOT NULL,
    case_name VARCHAR(255) NOT NULL,
    deponent_name VARCHAR(255) NOT NULL,
    date_range_text TEXT NOT NULL,
    interpreted_date_range JSONB,
    status VARCHAR(50) NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    initiating_email VARCHAR(255) NOT NULL,
    initiating_domain VARCHAR(255) NOT NULL
);
```

**participants**
```sql
CREATE TABLE participants (
    id SERIAL PRIMARY KEY,
    deposition_id INTEGER REFERENCES deposition_requests(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    domain VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

**scheduling_ledger**
```sql
CREATE TABLE scheduling_ledger (
    id SERIAL PRIMARY KEY,
    deposition_id INTEGER REFERENCES deposition_requests(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    event_details JSONB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actor VARCHAR(255),
    actor_domain VARCHAR(255)
);
```

### Performance Optimizations

**Indexes**:
- Primary keys on all tables
- Unique indexes on business keys (request_id, domain_name)
- Foreign key indexes for joins
- Composite indexes for common query patterns
- JSONB indexes for structured data queries

**Query Optimization**:
- Prepared statements in all models
- Connection pooling for database access
- Efficient pagination for large result sets
- Optimized joins for related data

### Data Retention

**Audit Trail**: 7-year retention for legal compliance
**Active Data**: Indefinite retention for operational needs
**Archived Cases**: Compressed storage after completion
**Backup Strategy**: Daily backups with 30-day retention

## API Integrations

### Gmail API Integration

**Authentication**: OAuth2 with refresh tokens
**Scopes Required**:
- `https://www.googleapis.com/auth/gmail.readonly`
- `https://www.googleapis.com/auth/gmail.modify`
- `https://www.googleapis.com/auth/gmail.send`

**Key Operations**:
- Email polling and retrieval
- Email content parsing (headers, body, attachments)
- Email labeling and organization
- Automated email sending
- Read/unread status management

**Rate Limiting**: Respects Gmail API quotas and implements exponential backoff

**Error Handling**:
- Token refresh automation
- Network error retry logic
- API quota management
- Graceful degradation

### Gemini AI API Integration

**Authentication**: API key-based authentication
**Model Used**: `gemini-1.5-flash` (configurable)
**Configuration**:
- Max tokens: 8192
- Temperature: 0.1 (for consistent output)
- Response format: JSON

**Key Operations**:
- Email content parsing and extraction
- Participant identification
- Date range interpretation
- Content validation and scoring
- Summary generation

**Prompt Engineering**:
- Structured JSON output requirements
- Comprehensive field definitions
- Validation rules and constraints
- Error handling instructions
- Confidence scoring mechanisms

**Error Handling**:
- API timeout management
- Response validation
- Fallback parsing strategies
- Rate limiting compliance

## Development Setup

### Prerequisites

1. **Docker & Docker Compose**: For containerized deployment
2. **Node.js v16+**: For running test scripts and utilities
3. **Git**: For version control
4. **Google Cloud Account**: For Gmail and Gemini API access

### Quick Start

1. **Clone Repository**:
```bash
git clone <repository-url>
cd DepoBot-n8n
```

2. **Environment Configuration**:
```bash
cp .env.example .env
# Edit .env with your API credentials
```

3. **API Setup**:
   - Follow `docs/gmail-api-setup.md` for Gmail API credentials
   - Follow `docs/gemini-ai-setup.md` for Gemini AI API key

4. **Run Setup Script**:
```bash
chmod +x scripts/setup.sh
./scripts/setup.sh
```

5. **Verify Installation**:
```bash
# Test Gmail API connection
node scripts/BasicGmailTest.js

# Test database connection
node scripts/simple-db-test.js

# Test Gemini AI connection
node scripts/test-gemini-service.js
```

### Development Workflow

1. **Start Services**:
```bash
docker-compose up -d
```

2. **Access Interfaces**:
   - n8n: http://localhost:5678
   - pgAdmin: http://localhost:5050

3. **Import Workflows**:
   - Import JSON files from `n8n-workflows/` directory into n8n

4. **Test Individual Components**:
```bash
# Test specific services
node scripts/test-gmail-service.js
node scripts/test-email-validation.js
node scripts/test-data-models.js
```

5. **Monitor Logs**:
```bash
# View all logs
tail -f logs/depobot-all.log

# View specific component logs
tail -f logs/depobot-email.log
tail -f logs/depobot-database.log
```

### Code Structure Guidelines

**Models**: Follow the established pattern with:
- Database configuration in constructor
- CRUD operations with error handling
- Comprehensive logging
- Input validation
- Performance timing

**Services**: Implement with:
- Clear initialization methods
- Comprehensive error handling
- Structured logging
- Configuration management
- Status reporting methods

**Testing**: Each component should have:
- Unit tests for core functionality
- Integration tests for external APIs
- Error condition testing
- Performance benchmarks

## Deployment Guide

### Production Deployment

#### 1. Server Requirements

**Minimum Specifications**:
- CPU: 2 cores
- RAM: 4GB
- Storage: 50GB SSD
- Network: Stable internet connection

**Recommended Specifications**:
- CPU: 4 cores
- RAM: 8GB
- Storage: 100GB SSD
- Network: High-speed internet with redundancy

#### 2. Environment Setup

**Operating System**: Ubuntu 20.04 LTS or similar
**Docker**: Latest stable version
**Docker Compose**: v2.0+

#### 3. Security Configuration

**Firewall Rules**:
```bash
# Allow only necessary ports
ufw allow 22    # SSH
ufw allow 80    # HTTP (if using reverse proxy)
ufw allow 443   # HTTPS (if using reverse proxy)
ufw deny 5432   # PostgreSQL (internal only)
ufw deny 5678   # n8n (internal only)
ufw deny 5050   # pgAdmin (internal only)
```

**SSL/TLS**: Use reverse proxy (nginx) with Let's Encrypt certificates

**Environment Variables**: Use secure secret management
```bash
# Use Docker secrets or external secret management
docker secret create gmail_client_secret gmail_client_secret.txt
docker secret create gemini_api_key gemini_api_key.txt
```

#### 4. Production Configuration

**Docker Compose Override**:
```yaml
# docker-compose.prod.yml
version: '3.8'
services:
  n8n:
    environment:
      - N8N_BASIC_AUTH_ACTIVE=true
      - N8N_BASIC_AUTH_USER=${N8N_AUTH_USER}
      - N8N_BASIC_AUTH_PASSWORD=${N8N_AUTH_PASSWORD}
    restart: unless-stopped
    
  postgres:
    environment:
      - POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password
    secrets:
      - postgres_password
    restart: unless-stopped
    
secrets:
  postgres_password:
    external: true
```

**Monitoring**: Implement comprehensive monitoring
```bash
# Add monitoring stack
docker-compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d
```

#### 5. Backup Strategy

**Automated Backups**:
```bash
# Add to crontab
0 2 * * * /path/to/scripts/backup-database.sh
0 3 * * 0 /path/to/scripts/weekly-backup.sh
```

**Backup Verification**:
```bash
# Test restore process monthly
./scripts/test-restore.sh
```

#### 6. Deployment Process

1. **Prepare Production Environment**:
```bash
# Clone repository
git clone <repository-url> /opt/depobot
cd /opt/depobot

# Set up environment
cp .env.example .env.prod
# Configure production values
```

2. **Deploy Services**:
```bash
# Deploy with production configuration
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

3. **Verify Deployment**:
```bash
# Run health checks
./scripts/health-check.sh

# Test all integrations
./scripts/integration-test.sh
```

4. **Configure Monitoring**:
```bash
# Set up log aggregation
./scripts/setup-monitoring.sh

# Configure alerts
./scripts/setup-alerts.sh
```

### Scaling Considerations

**Horizontal Scaling**:
- Multiple n8n instances with load balancing
- Database read replicas for reporting
- Redis for session management

**Performance Optimization**:
- Database connection pooling
- Email processing queues
- Caching for frequently accessed data
- CDN for static assets

## Testing Strategy

### Test Categories

#### 1. Unit Tests

**Model Tests** (`scripts/test-data-models.js`):
- CRUD operations
- Data validation
- Error handling
- Performance benchmarks

**Service Tests**:
- `test-gmail-service.js`: Gmail API integration
- `test-gemini-service.js`: AI parsing functionality
- `test-email-validation.js`: Validation logic
- `test-business-logic-services.js`: Core business logic

#### 2. Integration Tests

**API Integration Tests**:
- Gmail API connectivity and authentication
- Gemini AI API responses and parsing
- Database connectivity and operations
- n8n workflow execution

**End-to-End Tests**:
- Complete deposition request workflow
- Multi-participant coordination
- Error recovery scenarios
- Performance under load

#### 3. Test Execution

**Manual Testing**:
```bash
# Test individual components
node scripts/test-gmail-service.js
node scripts/test-gemini-service.js
node scripts/test-email-validation.js

# Test complete workflow
node scripts/test-complete-workflow.js
```

**Automated Testing**:
```bash
# Run all tests
npm test

# Run specific test suite
npm run test:models
npm run test:services
npm run test:integration
```

#### 4. Test Data Management

**Test Databases**: Separate test database instances
**Mock Data**: Realistic test data for various scenarios
**API Mocking**: Mock external APIs for reliable testing
**Cleanup**: Automated test data cleanup

### Quality Assurance

**Code Quality**:
- ESLint for code style consistency
- JSDoc for documentation
- Code coverage reporting
- Performance profiling

**Security Testing**:
- Input validation testing
- SQL injection prevention
- API security testing
- Authentication/authorization testing

## Monitoring and Logging

### Logging Architecture

**Structured Logging**: Winston-based logging with JSON format
**Log Levels**: error, warn, info, debug, trace
**Component Separation**: Dedicated loggers for each component

**Log Files**:
```
logs/
├── depobot-all.log          # All application logs
├── depobot-error.log        # Error logs only
├── depobot-info.log         # Important events
├── depobot-email.log        # Email processing
├── depobot-database.log     # Database operations
├── depobot-workflow.log     # Workflow execution
├── depobot-api.log          # API interactions
└── depobot-monitoring.log   # System monitoring
```

### Monitoring Metrics

**System Metrics**:
- CPU and memory usage
- Disk space utilization
- Network connectivity
- Database performance

**Application Metrics**:
- Email processing rates
- AI parsing success rates
- Workflow execution times
- Error rates by component

**Business Metrics**:
- Deposition requests processed
- Average processing time
- Participant response rates
- Consensus achievement rates

### Alerting

**Critical Alerts**:
- Service failures
- Database connectivity issues
- API quota exhaustion
- Security violations

**Warning Alerts**:
- High error rates
- Performance degradation
- Unusual activity patterns
- Resource utilization thresholds

### Monitoring Dashboard

**System Overview**:
- Service status indicators
- Performance metrics
- Error rate trends
- Resource utilization

**Business Dashboard**:
- Active deposition requests
- Processing pipeline status
- Participant response tracking
- Success rate metrics

## Security Considerations

### Authentication and Authorization

**Domain Whitelisting**: Only approved law firm domains can initiate requests
**API Security**: Secure storage and rotation of API keys
**Database Access**: Role-based database permissions
**Service Communication**: Internal service authentication

### Data Protection

**Encryption**:
- Data at rest: Database encryption
- Data in transit: TLS for all communications
- API keys: Encrypted storage

**Access Control**:
- Principle of least privilege
- Regular access reviews
- Audit logging for all access

### Privacy Compliance

**Data Minimization**: Collect only necessary information
**Retention Policies**: 7-year retention for legal compliance
**Data Anonymization**: Remove PII where possible
**Consent Management**: Clear data usage policies

### Security Monitoring

**Threat Detection**:
- Unusual access patterns
- Failed authentication attempts
- Suspicious email patterns
- API abuse detection

**Incident Response**:
- Automated threat response
- Security incident logging
- Escalation procedures
- Recovery protocols

## Troubleshooting

### Common Issues

#### 1. Gmail API Issues

**Problem**: Authentication failures
**Solution**:
```bash
# Test Gmail connection
node scripts/BasicGmailTest.js

# Check credentials
echo $GMAIL_API_CLIENT_ID
echo $GMAIL_API_CLIENT_SECRET
echo $GMAIL_API_REFRESH_TOKEN
```

**Problem**: Rate limiting
**Solution**: Implement exponential backoff and respect quotas

#### 2. Database Connection Issues

**Problem**: Connection refused
**Solution**:
```bash
# Check database status
docker-compose ps postgres

# Test connection
node scripts/simple-db-test.js

# Check logs
docker-compose logs postgres
```

**Problem**: Permission denied
**Solution**:
```bash
# Fix permissions
./scripts/fix-depobot-permissions.sh
```

#### 3. n8n Workflow Issues

**Problem**: Workflow execution failures
**Solution**:
- Check n8n logs in the web interface
- Verify service connections
- Test individual workflow nodes
- Check environment variables

#### 4. AI Parsing Issues

**Problem**: Gemini AI parsing failures
**Solution**:
```bash
# Test Gemini connection
node scripts/test-gemini-service.js

# Check API key
echo $GEMINI_API_KEY

# Review parsing logs
tail -f logs/depobot-email.log
```

### Diagnostic Tools

**Health Check Script**:
```bash
./scripts/health-check.sh
```

**Log Analysis**:
```bash
# Search for errors
grep -i error logs/depobot-all.log

# Monitor real-time logs
tail -f logs/depobot-all.log | grep -i error
```

**Database Diagnostics**:
```bash
# Check database performance
./scripts/database-diagnostics.sh

# Verify schema
./scripts/verify-database.sh
```

### Performance Troubleshooting

**Slow Email Processing**:
- Check Gmail API quotas
- Review email parsing logic
- Optimize database queries
- Monitor system resources

**High Memory Usage**:
- Check for memory leaks
- Optimize data structures
- Review caching strategies
- Monitor garbage collection

**Database Performance**:
- Analyze slow queries
- Check index usage
- Monitor connection pools
- Review query patterns

## Contributing Guidelines

### Development Standards

**Code Style**:
- Use ESLint configuration
- Follow existing naming conventions
- Maintain consistent indentation
- Add comprehensive comments

**Documentation**:
- Update README for new features
- Document API changes
- Maintain inline code documentation
- Update architecture diagrams

**Testing Requirements**:
- Write unit tests for new functions
- Add integration tests for new services
- Update existing tests for changes
- Maintain test coverage above 80%

### Contribution Process

1. **Fork Repository**: Create personal fork
2. **Create Branch**: Use descriptive branch names
3. **Make Changes**: Follow coding standards
4. **Test Changes**: Run full test suite
5. **Submit PR**: Include detailed description
6. **Code Review**: Address reviewer feedback
7. **Merge**: Squash commits before merge

### Feature Development

**New Services**:
- Follow existing service patterns
- Include comprehensive error handling
- Add appropriate logging
- Create corresponding tests

**Database Changes**:
- Create migration scripts
- Update model classes
- Test with existing data
- Document schema changes

**Workflow Updates**:
- Test in development environment
- Document workflow changes
- Update related documentation
- Verify backward compatibility

### Bug Fixes

**Issue Reporting**:
- Use issue templates
- Include reproduction steps
- Provide system information
- Attach relevant logs

**Fix Process**:
- Create focused fixes
- Add regression tests
- Update documentation
- Verify fix effectiveness

---

This technical architecture guide provides comprehensive information for developers to understand, set up, and contribute to the DepoBot framework. The system's modular design, comprehensive logging, and extensive testing make it maintainable and scalable for production use in legal environments.

For additional information, refer to the specific documentation files in the `docs/` directory and the inline code documentation throughout the codebase.
