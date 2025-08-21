#!/bin/bash
set -e

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}=========================================${NC}"
echo -e "${BLUE}DepoBot Docker Configuration Test Script${NC}"
echo -e "${BLUE}=========================================${NC}"

# Check if the containers are running
echo -e "\n${BLUE}Checking running containers...${NC}"
docker ps

# Test n8n connectivity
echo -e "\n${BLUE}Testing n8n connectivity...${NC}"
if curl -s -o /dev/null -w "%{http_code}" http://localhost:5678 | grep -q "200\|302"; then
    echo -e "${GREEN}n8n is accessible!${NC}"
else
    echo -e "${RED}n8n is not accessible. Check if the container is running.${NC}"
    exit 1
fi

# Test PostgreSQL connectivity
echo -e "\n${BLUE}Testing PostgreSQL connectivity...${NC}"
if docker exec -it $(docker ps -q -f name=postgres) pg_isready -h localhost -U n8n; then
    echo -e "${GREEN}PostgreSQL is accessible!${NC}"
else
    echo -e "${RED}PostgreSQL is not accessible. Check if the container is running.${NC}"
    exit 1
fi

# Check if depobot database exists
echo -e "\n${BLUE}Checking if depobot database exists...${NC}"
if docker exec -it $(docker ps -q -f name=postgres) psql -U n8n -d postgres -t -c "SELECT datname FROM pg_database WHERE datname = 'depobot';" | grep -q depobot; then
    echo -e "${GREEN}depobot database exists!${NC}"
else
    echo -e "${RED}depobot database does not exist. Check the initialization scripts.${NC}"
    exit 1
fi

# Test pgAdmin connectivity
echo -e "\n${BLUE}Testing pgAdmin connectivity...${NC}"
if curl -s -o /dev/null -w "%{http_code}" http://localhost:5050 | grep -q "200\|302"; then
    echo -e "${GREEN}pgAdmin is accessible!${NC}"
else
    echo -e "${RED}pgAdmin is not accessible. Check if the container is running.${NC}"
    exit 1
fi

# Check tables in the depobot database
echo -e "\n${BLUE}Checking tables in the depobot database...${NC}"
tables=$(docker exec -it $(docker ps -q -f name=postgres) psql -U depobot -d depobot -t -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';")
echo "Tables found:"
echo "$tables"

# Check if the approved_domains table has data
echo -e "\n${BLUE}Checking if approved_domains table has data...${NC}"
domains_count=$(docker exec -it $(docker ps -q -f name=postgres) psql -U depobot -d depobot -t -c "SELECT COUNT(*) FROM approved_domains;")
echo "Number of domains: $domains_count"

echo -e "\n${GREEN}=========================================${NC}"
echo -e "${GREEN}All tests passed successfully!${NC}"
echo -e "${GREEN}=========================================${NC}"

echo -e "\n${BLUE}DepoBot Docker environment is properly set up and running.${NC}"
echo -e "${BLUE}You can access:${NC}"
echo -e "  - n8n: http://localhost:5678"
echo -e "  - pgAdmin: http://localhost:5050"
echo -e "    - Email: admin@depobot.com"
echo -e "    - Password: admin"
echo -e "\n${BLUE}Database connection details:${NC}"
echo -e "  - Host: localhost"
echo -e "  - Port: 5432"
echo -e "  - Database: depobot"
echo -e "  - Username: depobot"
echo -e "  - Password: depobot_password"
