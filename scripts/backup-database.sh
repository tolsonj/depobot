#!/bin/bash
# Script to backup the DepoBot database

# Create timestamped backup filename
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="./backups"
BACKUP_FILE="$BACKUP_DIR/depobot_backup_$TIMESTAMP.sql"

# Ensure backup directory exists
mkdir -p $BACKUP_DIR

# Load environment variables
source .env

echo "Creating database backup: $BACKUP_FILE"
docker exec -t $(docker-compose ps -q postgres) pg_dump -U $DEPOBOT_DB_USER $DEPOBOT_DB_DATABASE > $BACKUP_FILE

if [ $? -eq 0 ]; then
  echo "Backup completed successfully!"
  echo "Backup saved to: $BACKUP_FILE"
  
  # Compress the backup
  gzip $BACKUP_FILE
  echo "Backup compressed: $BACKUP_FILE.gz"
else
  echo "Backup failed!"
fi
