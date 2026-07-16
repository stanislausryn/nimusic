#!/bin/sh
set -e

# Setup Postgres directories and permissions
mkdir -p /run/postgresql /var/lib/postgresql/data
chown -R postgres:postgres /run/postgresql /var/lib/postgresql/data

# Setup Redis directories and permissions
mkdir -p /var/lib/redis
chown -R redis:redis /var/lib/redis

# Initialize PostgreSQL if it hasn't been initialized
if [ -z "$(ls -A /var/lib/postgresql/data)" ]; then
    echo "Initializing PostgreSQL..."
    su-exec postgres initdb -D /var/lib/postgresql/data
    echo "host all all 0.0.0.0/0 md5" >> /var/lib/postgresql/data/pg_hba.conf
    echo "listen_addresses='*'" >> /var/lib/postgresql/data/postgresql.conf
fi

# Start PostgreSQL in the background
echo "Starting PostgreSQL..."
su-exec postgres postgres -D /var/lib/postgresql/data &
PG_PID=$!

# Wait for PostgreSQL to be ready
echo "Waiting for PostgreSQL to be ready..."
until su-exec postgres pg_isready -q; do
    sleep 1
done

# Create user and database if they don't exist
echo "Setting up Nimusic database..."
su-exec postgres psql -tc "SELECT 1 FROM pg_user WHERE usename = 'nimusic'" | grep -q 1 || su-exec postgres psql -c "CREATE USER nimusic WITH PASSWORD 'nimusic';"
su-exec postgres psql -tc "SELECT 1 FROM pg_database WHERE datname = 'nimusic'" | grep -q 1 || su-exec postgres psql -c "CREATE DATABASE nimusic OWNER nimusic;"
su-exec postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE nimusic TO nimusic;"
su-exec postgres psql -d nimusic -c "GRANT ALL ON SCHEMA public TO nimusic;"

# Start Redis in the background
echo "Starting Redis..."
su-exec redis redis-server --daemonize yes --dir /var/lib/redis

# Wait a moment for Redis to initialize
sleep 1

# Push database schema
echo "Pushing database schema..."
cd /app/packages/database
pnpm run push

# Start the Node.js application
echo "Starting Nimusic Server..."
cd /app/apps/server
exec node dist/app.js
