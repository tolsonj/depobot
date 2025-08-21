-- Database schema for DepoBot application

-- Connect to the depobot database
\c depobot;

-- Create tables

-- Approved Domains table
CREATE TABLE IF NOT EXISTS approved_domains (
    id SERIAL PRIMARY KEY,
    domain_name VARCHAR(255) UNIQUE NOT NULL,
    added_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) NOT NULL DEFAULT 'Active',
    description TEXT
);

-- Deposition Requests table
CREATE TABLE IF NOT EXISTS deposition_requests (
    id SERIAL PRIMARY KEY,
    request_id VARCHAR(255) UNIQUE NOT NULL,
    case_name VARCHAR(255) NOT NULL,
    deponent_name VARCHAR(255) NOT NULL,
    date_range_text TEXT NOT NULL,
    interpreted_date_range JSONB,
    status VARCHAR(50) NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    initiating_email VARCHAR(255) NOT NULL,
    initiating_domain VARCHAR(255) NOT NULL
);

-- Participants table
CREATE TABLE IF NOT EXISTS participants (
    id SERIAL PRIMARY KEY,
    deposition_id INTEGER REFERENCES deposition_requests(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    domain VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Participant Responses table
CREATE TABLE IF NOT EXISTS participant_responses (
    id SERIAL PRIMARY KEY,
    participant_id INTEGER REFERENCES participants(id) ON DELETE CASCADE,
    response_type VARCHAR(50) NOT NULL,
    response_text TEXT,
    proposed_dates JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Scheduling Ledger table
CREATE TABLE IF NOT EXISTS scheduling_ledger (
    id SERIAL PRIMARY KEY,
    deposition_id INTEGER REFERENCES deposition_requests(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    event_details JSONB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actor VARCHAR(255),
    actor_domain VARCHAR(255)
);

-- Reminder Schedule table
CREATE TABLE IF NOT EXISTS reminder_schedule (
    id SERIAL PRIMARY KEY,
    participant_id INTEGER REFERENCES participants(id) ON DELETE CASCADE,
    deposition_id INTEGER REFERENCES deposition_requests(id) ON DELETE CASCADE,
    reminder_type VARCHAR(50) NOT NULL,
    scheduled_time TIMESTAMP NOT NULL,
    sent_time TIMESTAMP,
    status VARCHAR(50) NOT NULL DEFAULT 'scheduled',
    custom_message TEXT,
    metadata JSONB,
    delivery_status VARCHAR(50),
    error_message TEXT,
    last_attempt TIMESTAMP,
    attempt_count INTEGER DEFAULT 0,
    cancelled_reason VARCHAR(255),
    cancelled_time TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Insert some test data for approved domains
INSERT INTO approved_domains (domain_name, status, description)
VALUES
    ('lawfirm1.com', 'Active', 'Test law firm 1'),
    ('lawfirm2.com', 'Active', 'Test law firm 2'),
    ('lawfirm3.com', 'Active', 'Test law firm 3')
ON CONFLICT (domain_name) DO NOTHING;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_deposition_requests_request_id ON deposition_requests(request_id);
CREATE INDEX IF NOT EXISTS idx_deposition_requests_status ON deposition_requests(status);
CREATE INDEX IF NOT EXISTS idx_participants_deposition_id ON participants(deposition_id);
CREATE INDEX IF NOT EXISTS idx_participants_email ON participants(email);
CREATE INDEX IF NOT EXISTS idx_participants_domain ON participants(domain);
CREATE INDEX IF NOT EXISTS idx_scheduling_ledger_deposition_id ON scheduling_ledger(deposition_id);
CREATE INDEX IF NOT EXISTS idx_scheduling_ledger_created_at ON scheduling_ledger(created_at);
CREATE INDEX IF NOT EXISTS idx_reminder_schedule_participant_id ON reminder_schedule(participant_id);
CREATE INDEX IF NOT EXISTS idx_reminder_schedule_deposition_id ON reminder_schedule(deposition_id);
CREATE INDEX IF NOT EXISTS idx_reminder_schedule_scheduled_time ON reminder_schedule(scheduled_time);
CREATE INDEX IF NOT EXISTS idx_reminder_schedule_status ON reminder_schedule(status);
