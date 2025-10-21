-- Create enum type for leave types
CREATE TYPE leave_type AS ENUM ('vacation', 'sick', 'special');
CREATE TYPE leave_status AS ENUM ('pending', 'approved', 'rejected');

-- Create leave_requests table
CREATE TABLE leave_requests (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    leave_type leave_type NOT NULL,
    status leave_status NOT NULL DEFAULT 'pending',
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create leave_balances table to track annual leave allocation
CREATE TABLE leave_balances (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    year INTEGER NOT NULL,
    vacation_total INTEGER NOT NULL DEFAULT 30,
    vacation_used INTEGER NOT NULL DEFAULT 0,
    special_total INTEGER NOT NULL DEFAULT 5,
    special_used INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, year)
);

-- Add some sample data
INSERT INTO leave_balances (user_id, year)
SELECT id, 2025 FROM users;