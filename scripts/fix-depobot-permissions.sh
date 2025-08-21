#!/bin/bash
# scripts/fix-depobot-permissions.sh
# Fix depobot user permissions for database access

set -e

echo "========================================"
echo "Fixing DepoBot User Permissions"
echo "========================================"

# Check if containers are running
if ! docker-compose ps | grep -q "Up"; then
    echo "Error: Docker containers are not running. Please start them first with 'docker-compose up -d'"
    exit 1
fi

echo "Granting permissions to depobot user..."

# Grant permissions on existing tables
docker exec -i depobot-n8n-postgres-1 psql -U n8n -d depobot << EOF
-- Grant permissions on all existing tables
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO depobot;

-- Grant permissions on all existing sequences
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO depobot;

-- Grant usage on schema
GRANT USAGE ON SCHEMA public TO depobot;

-- Set default privileges for future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO depobot;

-- Set default privileges for future sequences
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO depobot;
EOF

echo "Testing depobot user access..."

# Test the permissions
docker exec -i depobot-n8n-postgres-1 psql -U depobot -d depobot -c "SELECT COUNT(*) FROM approved_domains;" > /dev/null 2>&1

if [ $? -eq 0 ]; then
    echo "✅ Permissions fixed successfully!"
    echo "The depobot user can now access all tables in the depobot database."
    echo ""
    echo "You can now use pgAdmin with these credentials:"
    echo "  - Host: localhost"
    echo "  - Port: 5432"
    echo "  - Database: depobot"
    echo "  - Username: depobot"
    echo "  - Password: depobot_password"
else
    echo "❌ Error: Permissions fix failed. Please check the error messages above."
    exit 1
fi

echo ""
echo "========================================"
echo "Permission fix completed!"
echo "========================================"
