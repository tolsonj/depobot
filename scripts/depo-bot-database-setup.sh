#!/bin/bash

# Database setup script for DepoBot Framework
# This script sets up the database for the DepoBot application

echo "Setting up DepoBot database..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo "Error: Docker is not running. Please start Docker and try again."
  exit 1
fi

# Check if PostgreSQL container is running
if ! docker ps | grep -q postgres; then
  echo "PostgreSQL container is not running. Starting it now..."
  docker-compose up -d postgres
  
  # Wait for PostgreSQL to start
  echo "Waiting for PostgreSQL to start..."
  sleep 10
fi

# Create the database and user
echo "Creating database and user..."
docker exec -i postgres psql -U postgres <<EOF
CREATE DATABASE depobot;
CREATE USER depobot_user WITH ENCRYPTED PASSWORD 'depobot_password';
GRANT ALL PRIVILEGES ON DATABASE depobot TO depobot_user;
EOF

# Run the database initialization script
echo "Initializing database schema..."
docker exec -i postgres psql -U postgres -d depobot < database/init/01-init-depobot-db.sql

echo "Database setup completed successfully!"
