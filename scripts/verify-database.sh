
#!/bin/bash
set -e

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}=========================================${NC}"
echo -e "${BLUE}DepoBot Database Verification Script${NC}"
echo -e "${BLUE}=========================================${NC}"

# Check if Docker is running
echo -e "\n${BLUE}Checking if Docker is running...${NC}"
if ! docker info > /dev/null 2>&1; then
  echo -e "${RED}Error: Docker is not running. Please start Docker and try again.${NC}"
  exit 1
fi

# Check if PostgreSQL container is running
echo -e "\n${BLUE}Checking if PostgreSQL container is running...${NC}"
if ! docker ps | grep -q postgres; then
  echo -e "${RED}Error: PostgreSQL container is not running.${NC}"
  exit 1
fi

# Get PostgreSQL container ID
PG_CONTAINER=$(docker ps -q -f name=postgres)

# Verify database exists
echo -e "\n${BLUE}Checking if depobot database exists...${NC}"
DB_EXISTS=$(docker exec -i $PG_CONTAINER psql -U postgres -t -c "
  SELECT 1 FROM pg_database WHERE datname = 'depobot';
")

if [[ $DB_EXISTS == *"1"* ]]; then
  echo -e "${GREEN}✅ Database 'depobot' exists${NC}"
else
  echo -e "${RED}❌ Database 'depobot' does not exist${NC}"
  exit 1
fi

# Verify tables exist
echo -e "\n${BLUE}Checking if required tables exist...${NC}"
TABLES=$(docker exec -i $PG_CONTAINER psql -U postgres -d depobot -t -c "
  SELECT table_name FROM information_schema.tables 
  WHERE table_schema = 'public' 
  AND table_type = 'BASE TABLE';
")

# Define expected tables
EXPECTED_TABLES=("approved_domains" "deposition_requests" "participants" "participant_responses" "scheduling_ledger")

# Check if all expected tables exist
for table in "${EXPECTED_TABLES[@]}"; do
  if echo "$TABLES" | grep -q "$table"; then
    echo -e "${GREEN}✅ Table $table exists${NC}"
  else
    echo -e "${RED}❌ Table $table does not exist${NC}"
    exit 1
  fi
done

# Check if approved domains has data
echo -e "\n${BLUE}Checking if approved_domains table has data...${NC}"
DOMAIN_COUNT=$(docker exec -i $PG_CONTAINER psql -U postgres -d depobot -t -c "
  SELECT COUNT(*) FROM approved_domains;
")

DOMAIN_COUNT=$(echo "$DOMAIN_COUNT" | tr -d '[:space:]')

if [ "$DOMAIN_COUNT" -gt 0 ]; then
  echo -e "${GREEN}✅ Approved domains data loaded ($DOMAIN_COUNT domains)${NC}"
  
  # Show the domains
  echo -e "\n${BLUE}Approved domains:${NC}"
  docker exec -i $PG_CONTAINER psql -U postgres -d depobot -c "
    SELECT domain_name, status, description FROM approved_domains;
  "
else
  echo -e "${RED}⚠️ No approved domains found in the database${NC}"
fi

# Check database user
echo -e "\n${BLUE}Checking database user...${NC}"
USER_EXISTS=$(docker exec -i $PG_CONTAINER psql -U postgres -t -c "
  SELECT 1 FROM pg_roles WHERE rolname = 'depobot_user';
")

if [[ $USER_EXISTS == *"1"* ]]; then
  echo -e "${GREEN}✅ Database user 'depobot_user' exists${NC}"
else
  echo -e "${RED}❌ Database user 'depobot_user' does not exist${NC}"
fi

# Check indexes
echo -e "\n${BLUE}Checking database indexes...${NC}"
INDEXES=$(docker exec -i $PG_CONTAINER psql -U postgres -d depobot -t -c "
  SELECT indexname FROM pg_indexes WHERE schemaname = 'public';
")

# Check a few important indexes
for index in "idx_deposition_requests_request_id" "idx_participants_domain" "idx_scheduling_ledger_deposition_id"; do
  if echo "$INDEXES" | grep -q "$index"; then
    echo -e "${GREEN}✅ Index $index exists${NC}"
  else
    echo -e "${RED}❌ Index $index does not exist${NC}"
  fi
done

echo -e "\n${GREEN}=========================================${NC}"
echo -e "${GREEN}Database verification completed!${NC}"
echo -e "${GREEN}=========================================${NC}"
