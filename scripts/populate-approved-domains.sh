#!/bin/bash
# scripts/populate-approved-domains.sh
# Script to populate the approved domains database with law firm domains

# Set script to exit immediately if any command fails
set -e

# Display header
echo "========================================"
echo "Populating Approved Domains Database"
echo "========================================"

# Check if running from project root
if [ ! -f ".env" ]; then
  echo "Error: This script must be run from the project root directory"
  echo "Usage: ./scripts/populate-approved-domains.sh"
  exit 1
fi

# Load environment variables from .env file
echo "Loading configuration from .env file..."
if [ -f .env ]; then
  set -a  # automatically export all variables
  source .env
  set +a  # stop automatically exporting
else
  echo "Error: .env file not found"
  exit 1
fi

# Check if containers are running
echo "Checking if Docker containers are running..."
if ! docker-compose ps | grep -q "Up"; then
  echo "Error: Docker containers are not running. Please start them first:"
  echo "  docker-compose up -d"
  exit 1
fi

echo "✅ Docker containers are running"

# Create SQL script to populate approved domains
echo "Creating approved domains data..."
cat > /tmp/populate_domains.sql << 'EOF'
-- Clear existing test data
DELETE FROM approved_domains WHERE domain_name LIKE 'lawfirm%.com';

-- Insert real law firm domains
INSERT INTO approved_domains (domain_name, status, description) VALUES
-- Major Law Firms
('skadden.com', 'Active', 'Skadden, Arps, Slate, Meagher & Flom LLP'),
('sullcrom.com', 'Active', 'Sullivan & Cromwell LLP'),
('lw.com', 'Active', 'Latham & Watkins LLP'),
('kirkland.com', 'Active', 'Kirkland & Ellis LLP'),
('jonesday.com', 'Active', 'Jones Day'),
('gibsondunn.com', 'Active', 'Gibson, Dunn & Crutcher LLP'),
('paulweiss.com', 'Active', 'Paul, Weiss, Rifkind, Wharton & Garrison LLP'),
('simpsonthacher.com', 'Active', 'Simpson Thacher & Bartlett LLP'),
('weil.com', 'Active', 'Weil, Gotshal & Manges LLP'),
('debevoise.com', 'Active', 'Debevoise & Plimpton LLP'),

-- Regional Law Firms
('hoganlovells.com', 'Active', 'Hogan Lovells US LLP'),
('bakerbotts.com', 'Active', 'Baker Botts L.L.P.'),
('vinson-elkins.com', 'Active', 'Vinson & Elkins LLP'),
('bakerlaw.com', 'Active', 'Baker & Hostetler LLP'),
('bryancave.com', 'Active', 'Bryan Cave Leighton Paisner LLP'),
('davispolk.com', 'Active', 'Davis Polk & Wardwell LLP'),
('clearygottlieb.com', 'Active', 'Cleary Gottlieb Steen & Hamilton LLP'),
('mayerbrown.com', 'Active', 'Mayer Brown LLP'),
('morganlewis.com', 'Active', 'Morgan, Lewis & Bockius LLP'),
('sidley.com', 'Active', 'Sidley Austin LLP'),

-- Specialized Law Firms
('cooley.com', 'Active', 'Cooley LLP'),
('fenwick.com', 'Active', 'Fenwick & West LLP'),
('wilson.com', 'Active', 'Wilson Sonsini Goodrich & Rosati'),
('orrick.com', 'Active', 'Orrick, Herrington & Sutcliffe LLP'),
('gunderson.com', 'Active', 'Gunderson Dettmer Stough Villeneuve Franklin & Hachigian, LLP'),
('wsgr.com', 'Active', 'Wilson Sonsini Goodrich & Rosati'),
('mofo.com', 'Active', 'Morrison & Foerster LLP'),
('perkinscoie.com', 'Active', 'Perkins Coie LLP'),
('goodwinlaw.com', 'Active', 'Goodwin Procter LLP'),
('ropesgray.com', 'Active', 'Ropes & Gray LLP'),

-- Litigation Focused Firms
('quinnemanuel.com', 'Active', 'Quinn Emanuel Urquhart & Sullivan, LLP'),
('susmangodfrey.com', 'Active', 'Susman Godfrey L.L.P.'),
('boies.com', 'Active', 'Boies Schiller Flexner LLP'),
('kellogghansen.com', 'Active', 'Kellogg, Hansen, Todd, Figel & Frederick, P.L.L.C.'),
('bartlit.com', 'Active', 'Bartlit Beck Herman Palenchar & Scott LLP'),

-- IP and Patent Law Firms
('fish-law.com', 'Active', 'Fish & Richardson P.C.'),
('finnegan.com', 'Active', 'Finnegan, Henderson, Farabow, Garrett & Dunner, LLP'),
('knobbe.com', 'Active', 'Knobbe, Martens, Olson & Bear, LLP'),
('wolfgreenfield.com', 'Active', 'Wolf, Greenfield & Sacks, P.C.'),
('fitzpatrick.com', 'Active', 'Fitzpatrick, Cella, Harper & Scinto'),

-- Corporate and Transactional Firms
('cravath.com', 'Active', 'Cravath, Swaine & Moore LLP'),
('wachtell.com', 'Active', 'Wachtell, Lipton, Rosen & Katz'),
('milbank.com', 'Active', 'Milbank LLP'),
('friedfrank.com', 'Active', 'Fried, Frank, Harris, Shriver & Jacobson LLP'),
('cadwalader.com', 'Active', 'Cadwalader, Wickersham & Taft LLP'),

-- International Firms with US Presence
('freshfields.com', 'Active', 'Freshfields Bruckhaus Deringer LLP'),
('cliffordchance.com', 'Active', 'Clifford Chance US LLP'),
('linklaters.com', 'Active', 'Linklaters LLP'),
('allen-overy.com', 'Active', 'Allen & Overy LLP'),
('whitecase.com', 'Active', 'White & Case LLP'),

-- Boutique and Specialized Firms
('kobrekim.com', 'Active', 'Kobre & Kim LLP'),

-- Government and Public Interest
('justice.gov', 'Active', 'U.S. Department of Justice'),
('ftc.gov', 'Active', 'Federal Trade Commission'),
('sec.gov', 'Active', 'Securities and Exchange Commission'),
('uspto.gov', 'Active', 'United States Patent and Trademark Office'),
('usitc.gov', 'Active', 'United States International Trade Commission');

-- Update the sequence to avoid conflicts
SELECT setval('approved_domains_id_seq', (SELECT MAX(id) FROM approved_domains));
EOF

# Execute the SQL script
echo "Populating database with approved domains..."
docker exec -i depobot-n8n-postgres-1 psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE < /tmp/populate_domains.sql

# Verify the data was inserted
echo "Verifying data insertion..."
DOMAIN_COUNT=$(docker exec depobot-n8n-postgres-1 psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE -t -c "SELECT COUNT(*) FROM approved_domains;" | tr -d ' ')
echo "Total approved domains: $DOMAIN_COUNT"

# Show sample of inserted domains
echo "Sample of approved domains:"
docker exec depobot-n8n-postgres-1 psql -U $DB_POSTGRESDB_USER -d $DEPOBOT_DB_DATABASE -c "SELECT domain_name, description FROM approved_domains ORDER BY domain_name LIMIT 10;"

# Clean up temporary file
rm -f /tmp/populate_domains.sql

echo ""
echo "========================================"
echo "✅ Approved domains database populated successfully!"
echo "Total domains: $DOMAIN_COUNT"
echo "========================================"
