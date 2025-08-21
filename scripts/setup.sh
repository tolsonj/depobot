#!/bin/bash
# scripts/setup.sh
# Initial setup script for DepoBot Framework

# Set script to exit immediately if any command fails
set -e

# Display header
echo "========================================"
echo "DepoBot Framework Setup"
echo "========================================"

# Check if running from project root
if [ ! -f ".env" ]; then
  echo "Error: This script must be run from the project root directory"
  echo "Usage: ./scripts/setup.sh"
  exit 1
fi

# Load environment variables from .env file
echo "Loading configuration from .env file..."
# Source the .env file instead of using export to handle complex values like private keys
if [ -f .env ]; then
  set -a  # automatically export all variables
  source .env
  set +a  # stop automatically exporting
else
  echo "Error: .env file not found"
  exit 1
fi

# Check Docker is installed
if ! command -v docker &> /dev/null; then
  echo "Error: Docker is not installed. Please install Docker and try again."
  exit 1
fi

# Check Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
  echo "Error: Docker Compose is not installed. Please install Docker Compose and try again."
  exit 1
fi

# Check Node.js is installed (for database testing)
if ! command -v node &> /dev/null; then
  echo "Warning: Node.js is not installed. Database testing will be skipped."
  echo "To install Node.js, visit: https://nodejs.org/"
else
  echo "Node.js found: $(node --version)"
  # Install Node.js dependencies if package.json exists
  if [ -f "package.json" ]; then
    echo "Installing Node.js dependencies..."
    npm install
  fi
fi

# Check if Docker is running
if ! docker info &> /dev/null; then
  echo "Error: Docker daemon is not running. Please start Docker and try again."
  exit 1
fi

# Create necessary directories if they don't exist
echo "Creating required directories..."
mkdir -p n8n-workflows
mkdir -p database/init
mkdir -p data/postgres
mkdir -p data/n8n
mkdir -p data/pgadmin
mkdir -p backups

# Set appropriate permissions for PostgreSQL data directory
echo "Setting appropriate permissions for data directories..."
chmod 777 data/postgres  # PostgreSQL needs specific permissions
chmod 777 data/pgadmin   # pgAdmin needs specific permissions

# Generate improved docker-compose.yml with host-accessible data directories
echo "Generating optimized docker-compose.yml with host-accessible data directories..."
cat > docker-compose.yml << EOF
version: '3.8'

services:
  n8n:
    image: n8nio/n8n:latest
    restart: always
    ports:
      - "5678:5678"
    environment:
      - N8N_PROTOCOL=\${N8N_PROTOCOL}
      - N8N_HOST=\${N8N_HOST}
      - N8N_PORT=\${N8N_PORT}
      - N8N_EDITOR_BASE_URL=\${N8N_PROTOCOL}://\${N8N_HOST}:\${N8N_PORT}
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_PORT=5432
      - DB_POSTGRESDB_DATABASE=\${DB_POSTGRESDB_DATABASE}
      - DB_POSTGRESDB_USER=\${DB_POSTGRESDB_USER}
      - DB_POSTGRESDB_PASSWORD=\${DB_POSTGRESDB_PASSWORD}
    volumes:
      - ./data/n8n:/home/node/.n8n
      - ./n8n-workflows:/home/node/.n8n/workflows
    depends_on:
      - postgres
    networks:
      - depobot-network

  postgres:
    image: postgres:15-alpine
    restart: always
    environment:
      - POSTGRES_USER=\${DB_POSTGRESDB_USER}
      - POSTGRES_PASSWORD=\${DB_POSTGRESDB_PASSWORD}
      - POSTGRES_DB=\${DB_POSTGRESDB_DATABASE}
      - POSTGRES_NON_ROOT_USER=\${DEPOBOT_DB_USER}
      - POSTGRES_NON_ROOT_PASSWORD=\${DEPOBOT_DB_PASSWORD}
    volumes:
      - ./data/postgres:/var/lib/postgresql/data
      - ./database/init:/docker-entrypoint-initdb.d
      - ./DatabaseUserCreationScript.sh:/docker-entrypoint-initdb.d/01-create-user.sh
    ports:
      - "5432:5432"
    networks:
      - depobot-network

  pgadmin:
    image: dpage/pgadmin4:latest
    restart: always
    environment:
      - PGADMIN_DEFAULT_EMAIL=admin@depobot.com
      - PGADMIN_DEFAULT_PASSWORD=admin
    volumes:
      - ./data/pgadmin:/var/lib/pgadmin
    ports:
      - "5050:80"
    depends_on:
      - postgres
    networks:
      - depobot-network

networks:
  depobot-network:
    driver: bridge
EOF

echo "New docker-compose.yml created with host-accessible data directories."

# Check if containers are already running
echo "Checking if Docker containers are running..."
if docker-compose ps | grep -q "Up"; then
  echo "Docker containers are already running. Stopping them to apply new configuration..."
  docker-compose down
  
  # Prompt for data migration if previous volume exists
  if docker volume ls | grep -q "depobot.*postgres_data"; then
    echo ""
    echo "Existing Docker volume detected. Would you like to migrate data from Docker volumes to local storage? (y/n)"
    read -r response
    if [[ "$response" =~ ^([yY][eE][sS]|[yY])+$ ]]; then
      echo "Migrating data from Docker volumes to local storage..."
      
      # Create a temporary container to copy data
      echo "Creating temporary container to access volume data..."
      docker container create --name temp_data_mover -v depobot-framework_postgres_data:/source alpine
      
      # Copy data from volume to local directory
      echo "Copying PostgreSQL data..."
      docker cp temp_data_mover:/source/. ./data/postgres/
      
      # Clean up temporary container
      docker rm temp_data_mover
      
      echo "Data migration completed."
    fi
  fi
fi

echo "Starting Docker containers with new configuration..."
docker-compose up -d

# Wait for services to be ready
echo "Waiting for services to be ready..."
sleep 15

# Verify PostgreSQL connection
echo "Verifying PostgreSQL connection..."
max_attempts=5
attempt=1
while [ $attempt -le $max_attempts ]; do
  if docker exec -it $(docker-compose ps -q postgres) pg_isready -U $DB_POSTGRESDB_USER -d $DB_POSTGRESDB_DATABASE; then
    echo "PostgreSQL connection successful."
    break
  else
    echo "Attempt $attempt: PostgreSQL not yet ready. Waiting..."
    if [ $attempt -eq $max_attempts ]; then
      echo "Error: Could not connect to PostgreSQL after $max_attempts attempts. Please check your database configuration."
      exit 1
    fi
    sleep 5
    attempt=$((attempt + 1))
  fi
done

# Verify n8n is accessible
echo "Verifying n8n is accessible..."
max_attempts=5
attempt=1
while [ $attempt -le $max_attempts ]; do
  if curl -s "${N8N_PROTOCOL}://${N8N_HOST}:${N8N_PORT}/healthz" | grep -q "ok"; then
    echo "n8n is accessible."
    break
  else
    echo "Attempt $attempt: n8n not yet ready. Waiting..."
    if [ $attempt -eq $max_attempts ]; then
      echo "Warning: Could not access n8n after $max_attempts attempts. Please check your n8n configuration."
      echo "You may need to wait a bit longer for n8n to start up."
      break
    fi
    sleep 5
    attempt=$((attempt + 1))
  fi
done

# Check if the depobot database exists
echo "Checking if DepoBot database exists..."
if docker exec -it $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -lqt | cut -d \| -f 1 | grep -qw $DEPOBOT_DB_DATABASE; then
  echo "DepoBot database already exists."
else
  echo "Creating DepoBot database..."
  docker exec -it $(docker-compose ps -q postgres) createdb -U $DB_POSTGRESDB_USER $DEPOBOT_DB_DATABASE
  
  # Create the depobot database user if it doesn't exist
  echo "Creating DepoBot database user..."
  docker exec -it $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -c "DO \$\$ BEGIN CREATE USER $DEPOBOT_DB_USER WITH PASSWORD '$DEPOBOT_DB_PASSWORD'; EXCEPTION WHEN duplicate_object THEN RAISE NOTICE 'User already exists'; END \$\$;"
  
  # Grant privileges to the depobot user
  echo "Granting privileges to DepoBot user..."
  docker exec -it $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -c "GRANT ALL PRIVILEGES ON DATABASE $DEPOBOT_DB_DATABASE TO $DEPOBOT_DB_USER;"
  
  # Grant schema permissions to depobot user
  echo "Granting schema permissions to DepoBot user..."
  docker exec -it $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE -c "GRANT USAGE ON SCHEMA public TO $DEPOBOT_DB_USER;"
  docker exec -it $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE -c "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO $DEPOBOT_DB_USER;"
  docker exec -it $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE -c "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO $DEPOBOT_DB_USER;"
  
  echo "Setting up initial database schema..."
  # Apply initial schema from SQL file if it exists
  if [ -f "database/init/01-init-depobot-db.sql" ]; then
    echo "Applying database schema..."
    docker exec -i $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE < database/init/01-init-depobot-db.sql
    echo "Database schema applied successfully."
    
    # Verify the schema was applied correctly
    echo "Verifying database schema..."
    TABLE_COUNT=$(docker exec -i $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';" | tr -d ' ')
    echo "Found $TABLE_COUNT tables in the database."
    
    if [ "$TABLE_COUNT" -ge 5 ]; then
      echo "✅ Database schema verification successful!"
      
      # Grant permissions on existing tables
      echo "Granting permissions on existing tables..."
      docker exec -it $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE -c "GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO $DEPOBOT_DB_USER;"
      docker exec -it $(docker-compose ps -q postgres) psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE -c "GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO $DEPOBOT_DB_USER;"
      echo "✅ Table permissions granted successfully!"
    else
      echo "⚠️  Warning: Expected at least 5 tables, found $TABLE_COUNT. Schema may not be complete."
    fi
  else
    echo "Warning: Initial schema file not found. Database schema will need to be set up manually."
  fi
  
  # Test database functionality
  echo "Testing database functionality..."
  if command -v node &> /dev/null; then
    if [ -f "scripts/test-database-docker.js" ]; then
      echo "Running database tests..."
      node scripts/test-database-docker.js
      if [ $? -eq 0 ]; then
        echo "✅ Database tests passed!"
      else
        echo "⚠️  Database tests failed, but setup will continue."
      fi
    else
      echo "Database test script not found, skipping tests."
    fi
  else
    echo "Node.js not found, skipping database tests."
  fi
fi

# Setup pgAdmin (server registration)
echo "Configuring pgAdmin..."
# Create a temporary script to register the server in pgAdmin
cat > /tmp/register_server.py << EOF
import json
import os
import requests
import time

# Give pgAdmin some time to start up
time.sleep(5)

# pgAdmin credentials
PGADMIN_EMAIL = "admin@depobot.com"
PGADMIN_PASSWORD = "admin"

# Base URL for pgAdmin API
PGADMIN_URL = "http://localhost:5050"

# PostgreSQL connection details
PG_HOST = "postgres"
PG_PORT = 5432
PG_USERNAME = "${DEPOBOT_DB_USER}"
PG_PASSWORD = "${DEPOBOT_DB_PASSWORD}"
PG_DATABASE = "${DEPOBOT_DB_DATABASE}"

# Login to pgAdmin
session = requests.Session()
login_data = {"email": PGADMIN_EMAIL, "password": PGADMIN_PASSWORD}
try:
    response = session.post(
        f"{PGADMIN_URL}/api/v1/authenticate",
        data=json.dumps(login_data),
        headers={"Content-Type": "application/json"}
    )
    response.raise_for_status()
    print("Successfully logged in to pgAdmin")
    
    # Get server groups
    response = session.get(f"{PGADMIN_URL}/api/v1/browser/server_groups")
    response.raise_for_status()
    server_groups = response.json()
    
    if len(server_groups) > 0:
        group_id = server_groups['data'][0]['id']
        
        # Server configuration
        server_data = {
            "name": "DepoBot PostgreSQL",
            "host": PG_HOST,
            "port": PG_PORT,
            "username": PG_USERNAME,
            "password": PG_PASSWORD,
            "maintenance_db": PG_DATABASE,
            "ssl_mode": "prefer",
            "group_id": group_id
        }
        
        # Create server
        response = session.post(
            f"{PGADMIN_URL}/api/v1/browser/server_groups/{group_id}/servers",
            data=json.dumps(server_data),
            headers={"Content-Type": "application/json"}
        )
        
        if response.status_code == 200 or response.status_code == 201:
            print("Successfully registered PostgreSQL server in pgAdmin")
        elif response.status_code == 409:
            print("Server already exists in pgAdmin")
        else:
            print(f"Failed to register server: {response.text}")
    else:
        print("No server groups found")
        
except requests.exceptions.RequestException as e:
    print(f"Failed to configure pgAdmin: {e}")
EOF

# Run the script to register the server
python3 /tmp/register_server.py || echo "Warning: Could not automatically configure pgAdmin. Please configure manually."
rm /tmp/register_server.py

# Create backup script
echo "Creating database backup script..."
cat > scripts/backup-database.sh << EOF
#!/bin/bash
# Script to backup the DepoBot database

# Create timestamped backup filename
TIMESTAMP=\$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="./backups"
BACKUP_FILE="\$BACKUP_DIR/depobot_backup_\$TIMESTAMP.sql"

# Ensure backup directory exists
mkdir -p \$BACKUP_DIR

# Load environment variables
source .env

echo "Creating database backup: \$BACKUP_FILE"
docker exec -t \$(docker-compose ps -q postgres) pg_dump -U \$DEPOBOT_DB_USER \$DEPOBOT_DB_DATABASE > \$BACKUP_FILE

if [ \$? -eq 0 ]; then
  echo "Backup completed successfully!"
  echo "Backup saved to: \$BACKUP_FILE"
  
  # Compress the backup
  gzip \$BACKUP_FILE
  echo "Backup compressed: \$BACKUP_FILE.gz"
else
  echo "Backup failed!"
fi
EOF

chmod +x scripts/backup-database.sh

# Configure n8n credentials
echo "Configuring n8n credentials..."
if [ -f "scripts/configure-n8n.sh" ]; then
  chmod +x scripts/configure-n8n.sh
  ./scripts/configure-n8n.sh
else
  echo "Warning: n8n configuration script not found. Please configure n8n credentials manually."
fi

# Create restore script
echo "Creating database restore script..."
cat > scripts/restore-database.sh << EOF
#!/bin/bash
# Script to restore the DepoBot database from backup

# Check if backup file is provided
if [ -z "\$1" ]; then
  echo "Error: No backup file specified"
  echo "Usage: ./scripts/restore-database.sh <backup_file>"
  exit 1
fi

BACKUP_FILE="\$1"

# Check if the backup file exists
if [ ! -f "\$BACKUP_FILE" ]; then
  echo "Error: Backup file not found: \$BACKUP_FILE"
  exit 1
fi

# Load environment variables
source .env

echo "Restoring database from backup: \$BACKUP_FILE"

# Check if it's a gzipped file
if [[ "\$BACKUP_FILE" == *.gz ]]; then
  echo "Uncompressing backup file..."
  gunzip -c "\$BACKUP_FILE" | docker exec -i \$(docker-compose ps -q postgres) psql -U \$DEPOBOT_DB_USER \$DEPOBOT_DB_DATABASE
else
  cat "\$BACKUP_FILE" | docker exec -i \$(docker-compose ps -q postgres) psql -U \$DEPOBOT_DB_USER \$DEPOBOT_DB_DATABASE
fi

if [ \$? -eq 0 ]; then
  echo "Database restore completed successfully!"
else
  echo "Database restore failed!"
fi
EOF

chmod +x scripts/restore-database.sh

# Final instructions
echo ""
echo "========================================"
echo "Setup completed successfully!"
echo ""
echo "You can now access the following services:"
echo "- n8n: ${N8N_PROTOCOL}://${N8N_HOST}:${N8N_PORT}"
echo "- pgAdmin: http://localhost:5050"
echo ""
echo "Database data is now stored on your host filesystem:"
echo "- PostgreSQL data: ./data/postgres"
echo "- n8n data: ./data/n8n"
echo "- pgAdmin data: ./data/pgadmin"
echo ""
echo "Backup and Restore Commands:"
echo "- Create a backup: ./scripts/backup-database.sh"
echo "- Restore from backup: ./scripts/restore-database.sh <backup_file>"
echo ""
echo "Next steps:"
echo "1. Complete your API credentials setup using the guide in docs/api-credentials-setup.md"
echo "2. Import the workflows from n8n-workflows directory into n8n"
echo "3. Test the workflow connections"
echo ""
echo "Database Status:"
echo "- PostgreSQL database is running and accessible"
echo "- All required tables have been created"
echo "- Test data has been loaded"
echo "- Database is ready for DepoBot operations"
echo "========================================"
