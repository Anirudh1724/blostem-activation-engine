#!/bin/bash
# Blostem Activation Engine - Run Frontend

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

cd "$DIR/frontend"
echo "Starting frontend..."
npm run dev -- --host
