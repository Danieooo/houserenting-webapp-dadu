#!/bin/bash

# Get the directory of the script
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

echo "🌿 Starting House Renting App (Botanic Floria Premium) on macOS..."

# Check if npm is installed
if ! command -v npm &> /dev/null
then
    echo "❌ Error: npm is not installed. Please install Node.js first."
    exit 1
fi

# Function to clean up background processes on exit
cleanup() {
    echo ""
    echo "🛑 Stopping local servers..."
    kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
    exit
}

# Trap Ctrl+C (SIGINT) and exit (SIGTERM)
trap cleanup SIGINT SIGTERM

# Check if node_modules exists in backend, if not, install
if [ ! -d "$DIR/backend/node_modules" ]; then
    echo "📦 node_modules not found in backend/. Installing..."
    cd "$DIR/backend" && npm install
fi

# Generate Prisma Client if not generated
if [ ! -d "$DIR/backend/node_modules/.prisma" ]; then
    echo "⚡ Generating Prisma Client..."
    cd "$DIR/backend" && npx prisma generate
fi

# Check if node_modules exists in frontend, if not, install
if [ ! -d "$DIR/frontend/node_modules" ]; then
    echo "📦 node_modules not found in frontend/. Installing..."
    cd "$DIR/frontend" && npm install
fi

# Start Backend
echo "🚀 Starting Backend on http://localhost:5000..."
cd "$DIR/backend" && npm run dev &
BACKEND_PID=$!

# Start Frontend
echo "🚀 Starting Frontend on http://localhost:5173..."
cd "$DIR/frontend" && npm run dev &
FRONTEND_PID=$!

# Wait a moment for Vite to start up, then open browser
sleep 2
echo "🌐 Opening http://localhost:5173 in browser..."
open "http://localhost:5173"

# Keep the script running to keep backend and frontend alive
wait $BACKEND_PID $FRONTEND_PID
