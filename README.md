# Blostem Activation Velocity Engine

An AI-powered multi-agent orchestration engine to detect blockers, ensure regulatory compliance, generate personalized messaging, and optimize outreach timing for enterprise workflows.

## 🏗️ Architecture

The application operates on a decoupled full-stack architecture:
- **Backend**: FastAPI (Python) running a sequential multi-agent execution pipeline. Uses Redis Pub/Sub for resilient WebSocket event streaming (with automatic in-memory fallback if Redis is disabled).
- **Frontend**: React 18 (TypeScript, Vite) Professional Dashboard using a decoupled component structure to showcase live agent orchestration, data tables, and an interactive outreach sandbox.

## 🚀 Quickstart

We provide dedicated bash scripts that automatically handle environment setups and prevent common pathing conflicts (e.g. system `uvicorn` clashing with the virtual environment). Use these scripts for a guaranteed clean run.

### Prerequisites
- Node.js & npm (for frontend dependencies)
- Python 3.10+ (for backend)
- Redis server (Optional but recommended for robust event delivery)

### 1. Configuration
Copy the `.env.example` file to create your own local environment logic:
```bash
cp .env.example .env
```
Ensure your `OPENAI_API_KEY` is set inside the `.env` file if you wish to run the real LLM orchestration, otherwise it falls back safely.

### 2. Start the Backend
Open a terminal and run the background bash script. This will automatically set up the Python `venv`, install dependencies, and start the FastAPI uvicorn server in an isolated environment.
```bash
chmod +x run-backend.sh
./run-backend.sh
```

### 3. Start the Frontend
Open a **second terminal** and launch the React development server:
```bash
chmod +x run-frontend.sh
./run-frontend.sh
```

Navigate to `http://localhost:5173/` to view the engine interface. 

## 📁 Key Features Enabled

1. **Dashboard Overview**: Launch 4-agent orchestration pipelines instantly.
2. **Workflows & Companies List**: Polled CRM data tables rendering orchestration histories.
3. **Outreach Inbox**: Interactive view to click, preview, and directly modify AI-generated deployment emails.
4. **Execution Strategy**: Supports both "Fire Automatically" and localized "Schedule for Later" configurations to stage outreaches directly.

### Note for Reviewers
The `.gitignore` has been properly configured to avoid deploying local execution artifacts (`venv/`, `node_modules/`, `dist/`, `.env`). Proceed with standard Git commits.
