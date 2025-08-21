#!/bin/bash

# Verification script for DepoBot database
# This script checks if the database tables are properly created

echo "Verifying DepoBot database setup..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo "Error: Docker is not running. Please start Docker and try again."
  exit 1
fi

# Check if PostgreSQL container is running
if ! docker ps | grep -q postgres; then
  echo "Error: PostgreSQL container is not running."
  exit 1
fi

# Verify tables exist
echo "Checking database tables..."
TABLES=$(docker exec -i postgres psql -U postgres -d depobot -t -c "
  SELECT table_name FROM information_schema.tables 
  WHERE table_schema = 'public' 
  AND table_type = 'BASE TABLE';
")

# Define expected tables
EXPECTED_TABLES=("approved_domains" "deposition_requests" "participants" "participant_responses" "scheduling_ledger")

# Check if all expected tables exist
for table in "${EXPECTED_TABLES[@]}"; do
  if echo "$TABLES" | grep -q "$table"; then
    echo "✅ Table $table exists"
  else
    echo "❌ Table $table does not exist"
    exit 1
  fi
done

# Check if approved domains has data
DOMAIN_COUNT=$(docker exec -i postgres psql -U postgres -d depobot -t -c "
  SELECT COUNT(*) FROM approved_domains;
")

DOMAIN_COUNT=$(echo "$DOMAIN_COUNT" | tr -d '[:space:]')

if [ "$DOMAIN_COUNT" -gt 0 ]; then
  echo "✅ Approved domains data loaded ($DOMAIN_COUNT domains)"
else
  echo "⚠️ No approved domains found in the database"
fi

echo "Database verification completed successfully!"
