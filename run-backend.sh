#!/bin/bash
# Blostem Activation Engine - Run Script

# Get the script directory
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Start the backend API inside the isolated virtual environment
cd "$DIR/backend"
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
else
    source venv/bin/activate
fi

# Starting Uvicorn correctly via Python to bypass global conflicts
echo "Starting backend..."
python3 -m uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
