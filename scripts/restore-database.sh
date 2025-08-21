#!/bin/bash
# Script to restore the DepoBot database from backup

# Check if backup file is provided
if [ -z "$1" ]; then
  echo "Error: No backup file specified"
  echo "Usage: ./scripts/restore-database.sh <backup_file>"
  exit 1
fi

BACKUP_FILE="$1"

# Check if the backup file exists
if [ ! -f "$BACKUP_FILE" ]; then
  echo "Error: Backup file not found: $BACKUP_FILE"
  exit 1
fi

# Load environment variables
source .env

echo "Restoring database from backup: $BACKUP_FILE"

# Check if it's a gzipped file
if [[ "$BACKUP_FILE" == *.gz ]]; then
  echo "Uncompressing backup file..."
  gunzip -c "$BACKUP_FILE" | docker exec -i $(docker-compose ps -q postgres) psql -U $DEPOBOT_DB_USER $DEPOBOT_DB_DATABASE
else
  cat "$BACKUP_FILE" | docker exec -i $(docker-compose ps -q postgres) psql -U $DEPOBOT_DB_USER $DEPOBOT_DB_DATABASE
fi

if [ $? -eq 0 ]; then
  echo "Database restore completed successfully!"
else
  echo "Database restore failed!"
fi
