#!/bin/bash
# scripts/import-workflows.sh
# Script to automatically import all n8n workflows from JSON files

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
WORKFLOWS_DIR="n8n-workflows"
N8N_URL="http://localhost:5678"
N8N_API_ENDPOINT="$N8N_URL/api/v1/workflows"

echo -e "${BLUE}========================================"
echo "n8n Workflow Import Script"
echo -e "========================================${NC}"

# Check if .env file exists and load it (optional for local development)
if [ -f .env ]; then
  source .env
  echo -e "${GREEN}✓ Loaded .env file${NC}"
else
  echo -e "${YELLOW}Warning: .env file not found. Proceeding without API key for local development.${NC}"
fi

# Check if n8n is running
echo -e "${BLUE}Checking n8n status...${NC}"
n8n_status=$(curl -s -o /dev/null -w "%{http_code}" "$N8N_URL/health" || echo "000")

if [ "$n8n_status" != "200" ]; then
  echo -e "${RED}Error: n8n is not running or not accessible at $N8N_URL${NC}"
  echo -e "${YELLOW}Please start n8n with 'docker-compose up -d' first.${NC}"
  exit 1
fi

echo -e "${GREEN}✓ n8n is running${NC}"

# Check if workflows directory exists
if [ ! -d "$WORKFLOWS_DIR" ]; then
  echo -e "${RED}Error: Workflows directory '$WORKFLOWS_DIR' not found.${NC}"
  exit 1
fi

# Get list of workflow files
workflow_files=($(find "$WORKFLOWS_DIR" -name "*.json" -not -name ".gitkeep" | sort))

if [ ${#workflow_files[@]} -eq 0 ]; then
  echo -e "${YELLOW}No workflow files found in $WORKFLOWS_DIR directory.${NC}"
  exit 0
fi

echo -e "${BLUE}Found ${#workflow_files[@]} workflow files to import:${NC}"
for file in "${workflow_files[@]}"; do
  echo -e "  - $(basename "$file")"
done

echo ""

# Function to import a single workflow
import_workflow() {
  local file_path="$1"
  local filename=$(basename "$file_path")
  
  echo -e "${BLUE}Importing $filename...${NC}"
  
  # Read and validate JSON
  if ! jq empty "$file_path" 2>/dev/null; then
    echo -e "${RED}✗ Error: $filename is not valid JSON${NC}"
    return 1
  fi
  
  # Extract workflow name from JSON
  local workflow_name=$(jq -r '.name // "Unnamed Workflow"' "$file_path")
  
  # Clean the JSON by removing read-only properties and keeping only required fields
  local cleaned_json=$(jq '{name, nodes, connections, settings}' "$file_path")
  
  # Import the workflow
  if [ ! -z "$N8N_API_KEY" ]; then
    local response=$(curl -s -X POST "$N8N_API_ENDPOINT" \
      -H "Content-Type: application/json" \
      -H "X-N8N-API-KEY: $N8N_API_KEY" \
      -d "$cleaned_json" 2>&1)
  else
    local response=$(curl -s -X POST "$N8N_API_ENDPOINT" \
      -H "Content-Type: application/json" \
      -d "$cleaned_json" 2>&1)
  fi
  
  # Check if import was successful
  if echo "$response" | jq -e '.id' >/dev/null 2>&1; then
    local workflow_id=$(echo "$response" | jq -r '.id')
    echo -e "${GREEN}✓ Successfully imported '$workflow_name' (ID: $workflow_id)${NC}"
    return 0
  else
    echo -e "${RED}✗ Failed to import '$workflow_name'${NC}"
    echo -e "${RED}Response: $response${NC}"
    return 1
  fi
}

# Import all workflows
successful_imports=0
failed_imports=0

for workflow_file in "${workflow_files[@]}"; do
  if import_workflow "$workflow_file"; then
    ((successful_imports++))
  else
    ((failed_imports++))
  fi
  echo ""
done

# Summary
echo -e "${BLUE}========================================"
echo "Import Summary"
echo -e "========================================${NC}"
echo -e "${GREEN}Successfully imported: $successful_imports workflows${NC}"
if [ $failed_imports -gt 0 ]; then
  echo -e "${RED}Failed imports: $failed_imports workflows${NC}"
fi

echo ""
echo -e "${BLUE}You can now access your workflows at: $N8N_URL${NC}"

# List imported workflows
echo -e "${BLUE}Fetching current workflows...${NC}"
if [ ! -z "$N8N_API_KEY" ]; then
  current_workflows=$(curl -s -X GET "$N8N_API_ENDPOINT" \
    -H "X-N8N-API-KEY: $N8N_API_KEY" 2>/dev/null)
else
  current_workflows=$(curl -s -X GET "$N8N_API_ENDPOINT" 2>/dev/null)
fi

if echo "$current_workflows" | jq -e '.data' >/dev/null 2>&1; then
  echo -e "${GREEN}Current workflows in n8n:${NC}"
  echo "$current_workflows" | jq -r '.data[] | "  - \(.name) (ID: \(.id))"'
else
  echo -e "${YELLOW}Could not fetch current workflows list.${NC}"
fi

exit $failed_imports
