#!/bin/bash
set -e

echo "Running database setup scripts..."

# Run database reset and seed scripts
python scripts/reset_database.py --yes
python scripts/seed_database.py --yes
python scripts/seed_apu_data.py

echo "Database setup complete. Starting application..."

# Execute the main command (uvicorn)
exec "$@"
