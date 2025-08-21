#!/bin/bash
# cleanup.sh - Remove all generated files and directories for a clean Git repository

# Stop any running containers and remove them
echo "Stopping and removing Docker containers..."
docker-compose down -v 2>/dev/null || true

# Remove data directories
echo "Removing data directories..."
rm -rf data/
rm -rf backups/
rm -rf logs/

# Remove generated Docker networks, volumes, and images
echo "Cleaning up Docker resources..."
docker network rm depobot-network 2>/dev/null || true
docker volume rm depobot-framework_postgres_data depobot-framework_n8n_data 2>/dev/null || true

# Remove Docker images used by this project
echo "Removing Docker images..."
docker rmi n8nio/n8n:latest 2>/dev/null || true
docker rmi postgres:15-alpine 2>/dev/null || true
docker rmi dpage/pgadmin4:latest 2>/dev/null || true

# Remove created files
echo "Removing generated files..."
rm -f scripts/backup-database.sh
rm -f scripts/restore-database.sh
rm -f scripts/test-database-connection.js
rm -f scripts/test-database-docker.js
rm -f scripts/verify-setup.sh
rm -f scripts/populate-approved-domains.sh
rm -f scripts/monitoring-dashboard.js
rm -f scripts/log-management.sh
rm -f scripts/test-logging.js
rm -f config/logging-config.js
rm -f services/monitoring-service.js
rm -f docker-compose.yml

# Remove data model files
rm -f models/DepositionRequest.js
rm -f models/Participant.js
rm -f models/SchedulingLedger.js
rm -f models/ApprovedDomain.js
rm -f scripts/test-data-models.js
rm -f scripts/simple-db-test.js
rm -f scripts/test-approved-domain.js

# Remove Gmail service files
rm -f services/GmailService.js
rm -f scripts/test-gmail-service.js
rm -f docs/gmail-api-setup.md

# Remove Gemini AI service files
rm -f services/GeminiService.js
rm -f scripts/test-gemini-service.js
rm -f docs/gemini-ai-setup.md

# Remove additional email processing service files
rm -f services/EmailValidationService.js
rm -f scripts/test-email-validation.js
rm -f services/ParticipantExtractionService.js
rm -f services/DomainVerificationService.js
rm -f scripts/test-email-processing.js

# Remove other service files
rm -f services/monitoring-service.js

# Remove documentation files
rm -f docs/naming-conventions.md
rm -f docker_compose.yml
rm -f QUICK_START.md

# Remove any generated workflow files
echo "Cleaning up workflow files..."
rm -f n8n-workflows/*.json

# Remove any generated database files
echo "Cleaning up database files..."
find database/init -type f -not -name "01-init-depobot-db.sql" -delete 2>/dev/null || true

# Remove any logs or temp files
echo "Removing logs and temporary files..."
rm -f *.log
rm -f tmp_*

# Remove .env file (but keep .env.example)
echo "Removing .env file..."
rm -f .env

# Create necessary empty directories for Git to track
echo "Creating empty directories for Git structure..."
mkdir -p n8n-workflows
mkdir -p database/init
mkdir -p scripts
mkdir -p config
mkdir -p models
mkdir -p services

# Create .gitkeep files in empty directories
touch n8n-workflows/.gitkeep
touch database/init/.gitkeep
touch scripts/.gitkeep
touch config/.gitkeep
touch models/.gitkeep
touch services/.gitkeep

# Create a .gitignore file
echo "Creating .gitignore file..."
cat > .gitignore << EOF
# Environment variables
.env

# Data directories
/data/
/backups/

# Generated workflow files
/n8n-workflows/*.json
!/n8n-workflows/.gitkeep

# Logs
*.log

# Docker volumes
/docker/volumes/

# Temporary files
/tmp/
tmp_*

# IDE files
.idea/
.vscode/
*.swp
*.swo

# OS specific files
.DS_Store
Thumbs.db
EOF

echo "Cleanup completed. You now have a minimal repository ready for Git."
echo "To initialize it, run:"
echo "  git init"
echo "  git add ."
echo "  git commit -m 'Initial commit'"
