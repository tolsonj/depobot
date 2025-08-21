# DepoBot Framework Docker Setup

This directory contains the Docker configuration for the DepoBot framework development environment.

## Prerequisites

- Docker and Docker Compose installed on your system
- Git to clone this repository
- Node.js (v12 or later) for running test scripts

## Getting Started

1. Clone the repository:
   ```
   git clone <repository-url>
   cd depobot-framework
   ```

2. Configure environment variables:
    - Copy `.env.example` to `.env`
    - Fill in the required API credentials for Gmail and Gemini AI

3. **Set Up Google Cloud Project for Gmail API Access**:

   The DepoBot framework requires access to Gmail to monitor and respond to deposition scheduling emails. Follow these steps to set up the required credentials:

    1. **Create a Google Cloud Project**:
        - Go to [Google Cloud Console](https://console.cloud.google.com/)
        - Create a new project or select an existing one
        - Enable the Gmail API: Navigate to "APIs & Services" > "Library" and search for "Gmail API"
        - Click on Gmail API and press "Enable"

    2. **Configure OAuth Consent Screen**:
        - Go to "APIs & Services" > "OAuth consent screen"
        - Select "External" user type (unless you have a Google Workspace account)
        - Fill in the required application information
        - Add the scopes for Gmail:
            - `.../auth/gmail.readonly` (to read emails)
            - `.../auth/gmail.send` (to send emails)
            - `.../auth/gmail.modify` (to modify email labels)
        - Add your email as a test user

    3. **Create OAuth Credentials**:
        - Go to "APIs & Services" > "Credentials"
        - Click "Create Credentials" > "OAuth client ID"
        - Select "Web application" as the application type
        - Add these authorized redirect URIs:
            - `https://developers.google.com/oauthplayground` (for token generation)
            - `http://localhost:5678/oauth2/callback` (for n8n integration)
        - Click "Create" and note your Client ID and Client Secret
        - Add these values to your `.env` file:
          ```
          GMAIL_API_CLIENT_ID=your-client-id
          GMAIL_API_CLIENT_SECRET=your-client-secret
          ```

4. **Get the Gmail API Refresh Token**:
    - Visit [Google OAuth Playground](https://developers.google.com/oauthplayground/)
    - Click the gear icon (⚙️) in the top-right corner
    - Select "Use your own OAuth credentials"
    - Enter your Client ID and Client Secret from the previous step
    - Click "Close"
    - In the left panel, find "Gmail API v1" and select these scopes:
        - `https://www.googleapis.com/auth/gmail.readonly`
        - `https://www.googleapis.com/auth/gmail.send`
        - `https://www.googleapis.com/auth/gmail.modify`
    - Click "Authorize APIs" and sign in with the Gmail account you want to use
    - After authorization, click "Exchange authorization code for tokens"
    - Copy the refresh token and add it to your `.env` file:
      ```
      GMAIL_API_REFRESH_TOKEN=your-refresh-token
      ```
    - Also update the monitored account:
      ```
      GMAIL_MONITORED_ACCOUNT=your-email@example.com
      ```

5. **Test your Gmail API connection**:

   Before proceeding with the full deployment, it's crucial to verify that your Gmail API credentials are working correctly. This confirms that the DepoBot will be able to access and process emails.

   ```bash
   # Install required dependencies
   npm install googleapis@105.0.0 dotenv

   # Run the test script
   node BasicGmailTest.js
   ```

   If successful, you'll see output showing your Gmail account email and message count. If you encounter issues, follow the troubleshooting tips displayed by the script.

6. Start the Docker containers:
   ```
   docker-compose up -d
   ```

7. Access the services:
    - n8n: http://localhost:5678
    - pgAdmin: http://localhost:5050

8. First-time setup:
    - Run the initial setup script:
      ```
      ./scripts/setup.sh
      ```

9. **Import n8n Workflows**:

   The DepoBot framework includes pre-built n8n workflows that need to be imported into your n8n instance. These workflows are located in the `n8n-workflows/` directory and handle the complete deposition scheduling automation.

   ### Available Workflows

   - **deposition-request-initiation.json** - Monitors Gmail for new deposition requests and initiates processing
   - **participant-identification.json** - Extracts and validates participant information from emails
   - **progress-synthesis-update.json** - Tracks consensus and updates scheduling progress
   - **automated-follow-up.json** - Sends automated reminders and follow-up emails
   - **final-agreement-confirmation.json** - Handles final scheduling confirmations
   - **case-archival.json** - Archives completed cases and cleans up data
   - **scheduling-ledger-update.json** - Maintains audit trail of all scheduling activities

   ### Method 1: Automatic Import (Recommended)

   Use the automated import script to load all workflows at once:

   ```bash
   # Make sure n8n is running
   docker-compose up -d

   # Run the automated import script
   ./scripts/import-workflows.sh
   ```

   **Prerequisites for Automatic Import:**
   - Add your n8n API key to the `.env` file:
     ```
     N8N_API_KEY=your-n8n-api-key-here
     ```
   - To get your API key:
     1. Open n8n at http://localhost:5678
     2. Go to Settings → API Keys
     3. Click "Create API Key"
     4. Copy the key and add it to your `.env` file

   ### Method 2: Manual Import

   If you prefer to import workflows manually or the automatic script fails:

   1. **Access n8n Interface:**
      - Open your browser and go to `http://localhost:5678`
      - Log in with the credentials: `jtolson@mytechconcepts.com` / `3201Bigdaddy!`

   2. **Import Each Workflow:**
      - Click the **"+" button** to create a new workflow
      - Click on the **three dots menu** (⋯) in the top right corner
      - Select **"Import from File"**
      - Choose one of the JSON files from the `n8n-workflows/` directory
      - Click **"Save"** after importing each workflow

   3. **Repeat for All Workflows:**
      - Import each of the 7 workflow files listed above
      - Ensure each workflow is saved after importing

   ### Verifying Workflow Import

   After importing (either method), verify the workflows are loaded:

   1. Go to the n8n workflows page: http://localhost:5678/workflows
   2. You should see all 7 DepoBot workflows listed
   3. Each workflow should show as "Inactive" initially
   4. Click on each workflow to review and activate as needed

   ### Workflow Dependencies

   **Important:** Before activating workflows, ensure you have:
   - ✅ Gmail API credentials configured (steps 3-5 above)
   - ✅ Gemini AI API key in your `.env` file
   - ✅ Database properly initialized
   - ✅ All required credentials configured in n8n (run `./scripts/configure-n8n.sh`)

   ### Troubleshooting Workflow Import

   **Workflows not appearing after import:**
   - Check that you're logged into the correct n8n instance
   - Verify the JSON files are valid (they should be if downloaded from this repository)
   - Try refreshing the browser page

   **Import script fails:**
   - Ensure n8n is running: `docker-compose ps`
   - Check that `N8N_API_KEY` is set in your `.env` file
   - Verify the API key is valid in n8n Settings → API Keys

   **Workflows show errors:**
   - Run the credential configuration script: `./scripts/configure-n8n.sh`
   - Check that all required environment variables are set in `.env`
   - Verify Gmail API and Gemini AI credentials are working

   ### 📚 Additional Resources

   For detailed workflow information, see:
   - **[Workflow Setup Guide](docs/workflow-setup-guide.md)** - Comprehensive workflow import and configuration guide
   - **[Technical Architecture Guide](TECHNICAL_ARCHITECTURE_GUIDE.md)** - Complete system architecture documentation

## Why Gmail API Authentication Is Required

The DepoBot framework relies on Gmail API for several critical functions:

1. **Email Monitoring**: Automatically detecting new deposition requests
2. **Email Processing**: Extracting scheduling information from emails
3. **Communication**: Sending updates and confirmations to all parties
4. **Status Tracking**: Organizing emails by labeling them appropriately

For these features to work, the system needs OAuth2 authentication which provides:
- Secure access without storing email passwords
- Fine-grained permissions control via scopes
- Token-based authentication that can be revoked if needed
- Compliance with modern security standards

## Understanding OAuth2 Authentication Components

- **Client ID and Client Secret**: Identify your application to Google's servers
- **Redirect URI**: Where Google sends the user after granting permissions
- **Scopes**: Define what your application can do with the Gmail account
- **Refresh Token**: A long-lived token that allows the application to get new access tokens
- **Access Token**: A short-lived token (1 hour) used for actual API calls

## Important Notes About Gmail API Authentication

- The refresh token is long-lived but will expire if unused for 6 months
- If you need a new refresh token, repeat the OAuth Playground process
- Keep your Client Secret and Refresh Token secure - they provide access to the email account
- The email account used should be dedicated to the DepoBot system
- Gmail API has usage quotas that should be sufficient for the expected 10 depositions per day

## Services Included

- **n8n**: Workflow automation platform
- **PostgreSQL**: Database for storing deposition data
- **pgAdmin**: Web-based PostgreSQL administration tool

## Database Credentials

### 🔐 **PostgreSQL Database Access**

#### **n8n Database (Primary Database)**
- **Username**: `n8n`
- **Password**: `n8n`
- **Database**: `n8n`
- **Host**: `localhost` (or `postgres` from within Docker containers)
- **Port**: `5432`

#### **DepoBot Database (Application Database)**
- **Username**: `depobot`
- **Password**: `depobot_password`
- **Database**: `depobot`
- **Host**: `localhost` (or `postgres` from within Docker containers)
- **Port**: `5432`

### 🗄️ **Web Interface Access**

#### **pgAdmin Web Interface**
- **URL**: `http://localhost:5050`
- **Email**: `admin@depobot.com`
- **Password**: `admin`

#### **n8n Web Interface**
- **URL**: `http://localhost:5678`
- **Username/Email**: `jtolson@mytechconcepts.com`
- **Password**: `3201Bigdaddy!`

### 🔒 **n8n Basic Authentication (Optional)**

The n8n instance can be secured with Basic HTTP Authentication using environment variables. This adds an additional layer of security before users can access the n8n web interface.

#### **What are N8N_BASIC_AUTH_USER and N8N_BASIC_AUTH_PASSWORD?**

These environment variables enable n8n's built-in Basic Authentication feature:

- **N8N_BASIC_AUTH_USER**: Username for HTTP Basic Authentication
- **N8N_BASIC_AUTH_PASSWORD**: Password for HTTP Basic Authentication
- **N8N_BASIC_AUTH_ACTIVE**: Must be set to `true` to enable Basic Authentication

#### **Current Configuration**

The DepoBot application currently does **NOT** use Basic Authentication. Access control is handled through n8n's internal user management system with the credentials listed above.

#### **How to Enable Basic Authentication**

To add Basic Authentication security, update your `docker-compose.yml` file:

```yaml
services:
  n8n:
    image: n8nio/n8n:latest
    environment:
      - N8N_BASIC_AUTH_ACTIVE=true
      - N8N_BASIC_AUTH_USER=jtolson@mytechconcepts.com
      - N8N_BASIC_AUTH_PASSWORD=3201Bigdaddy!
      # ... other existing environment variables
```

#### **Security Differences**

- **Basic Auth** (N8N_BASIC_AUTH_*): Browser-level HTTP authentication that appears before accessing the n8n interface
- **n8n User Account**: Internal n8n user management system (currently configured with the credentials above)

#### **Security Considerations**

- **Password Hashing**: For enhanced security, set `N8N_BASIC_AUTH_HASH=true` and provide a hashed password
- **Special Characters**: Enclose passwords with special characters in quotes
- **Production Use**: Consider enabling Basic Authentication for production deployments

### 📋 **Quick Reference Table**

| Component | Username | Password | Database | Port | Access Method |
|-----------|----------|----------|----------|------|---------------|
| **n8n Database** | `n8n` | `n8n` | `n8n` | 5432 | Direct PostgreSQL |
| **DepoBot Database** | `depobot` | `depobot_password` | `depobot` | 5432 | Direct PostgreSQL |
| **pgAdmin** | `admin@depobot.com` | `admin` | - | 5050 | Web Interface |
| **n8n** | `jtolson@mytechconcepts.com` | `3201Bigdaddy!` | - | 5678 | Web Interface |

### 🔗 **Connection Examples**

#### **Direct PostgreSQL Connection**
```bash
# Connect to n8n database
psql -h localhost -p 5432 -U n8n -d n8n

# Connect to depobot database
psql -h localhost -p 5432 -U depobot -d depobot
```

#### **Docker Container Connection**
```bash
# Connect to n8n database from within Docker
docker exec -it $(docker-compose ps -q postgres) psql -U n8n -d n8n

# Connect to depobot database from within Docker
docker exec -it $(docker-compose ps -q postgres) psql -U depobot -d depobot
```

#### **Web Interface Access**
- **pgAdmin**: http://localhost:5050 (admin@depobot.com / admin)
- **n8n**: http://localhost:5678 (jtolson@mytechconcepts.com / 3201Bigdaddy!)

### 🔒 **Security Notes**
- These are development credentials and should be changed for production use
- The passwords are stored in the `.env` file which should be kept secure
- Consider using environment variables or a secrets management system for production deployments

### 🔧 **Troubleshooting Database Access**

#### **Permission Denied Error**
If you encounter a "permission denied for table" error when using the `depobot` user in pgAdmin, run the permissions fix script:

```bash
./scripts/fix-depobot-permissions.sh
```

This script will:
- Grant all necessary permissions to the `depobot` user
- Set default privileges for future tables
- Test the access to ensure it's working correctly

#### **Common Issues**
- **Tables owned by n8n user**: The setup script creates tables with the `n8n` user as owner, but the `depobot` user needs explicit permissions
- **Schema access**: The `depobot` user needs `USAGE` permission on the `public` schema
- **Future tables**: Default privileges ensure new tables are automatically accessible to the `depobot` user

## Configuration

The Docker setup includes:
- Persistent volumes for n8n data and PostgreSQL data
- Initialization scripts for the database
- Shared folders for workflows and configuration

## Project Structure
/ ├── docker-compose.yml ├── .env ├── .env.example ├── BasicGmailTest.js ├── n8n-workflows/ │ └── .gitkeep ├── database/ │ └── init/ │ └── 01-init-depobot-db.sql └── README.md


## Recent Updates

### Version 1.1 - Docker Configuration Setup
- Created Docker Compose configuration with three main services:
    - n8n workflow automation platform
    - PostgreSQL database for storing application data
    - pgAdmin for database administration
- Set up proper networking between services
- Configured persistent volumes for data storage
- Created shared volume mapping for workflows and database initialization

### Version 1.1.1 - Docker Configuration Testing
- Created and tested the `setup.sh` script to automate environment initialization
- Added database initialization script to create required tables automatically
- Implemented the `DatabaseUserCreationScript.sh` for proper database user setup
- Tested end-to-end deployment to ensure all services start correctly
- Verified proper connectivity between n8n and PostgreSQL
- Confirmed successful database schema creation with required tables:
    - approved_domains
    - deposition_requests
    - participants
    - participant_responses
    - scheduling_ledger

### Version 1.2 - Gmail API Integration
- Added comprehensive documentation for setting up Google Cloud Project
- Created detailed instructions for obtaining Gmail API credentials
- Improved test script (BasicGmailTest.js) for verifying Gmail API connectivity
- Added explanation of OAuth2 components and their importance
- Updated troubleshooting guidance for Gmail API authentication issues
# DepoBot Database

This directory contains the database initialization and configuration files for the DepoBot framework.

## Structure

- `init/` - Contains database initialization SQL scripts
  - `01-init-depobot-db.sql` - Main schema definition with tables for deposition requests and audit logs

## Database Schema

The DepoBot system uses PostgreSQL and includes the following tables:

1. **approved_domains** - Stores the list of pre-approved law firm domains
2. **deposition_requests** - Main table for tracking deposition requests
3. **participants** - Stores information about participants in each deposition
4. **participant_responses** - Tracks responses from participants about scheduling
5. **scheduling_ledger** - Audit trail for all scheduling activities

## Setup

The database is automatically set up when running the Docker Compose configuration. The initialization scripts in `init/` are executed when the PostgreSQL container starts for the first time.

To manually set up the database:

1. Ensure Docker is running
2. Run `scripts/setup-database.sh`
3. Verify the setup with `scripts/verify-database.sh`

## Maintenance

For database maintenance tasks:

- Backup: `docker exec -t postgres pg_dump -U postgres depobot > backup.sql`
- Restore: `cat backup.sql | docker exec -i postgres psql -U postgres -d depobot`
