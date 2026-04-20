import asyncio
import json
import uuid
import logging

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from src.config.settings import settings
from src.infra.event_bus import init_event_bus, close_event_bus, get_event_bus, Event
from src.infra.session import init_session_manager, close_session_manager, get_session_manager
from src.agents.orchestrator import AgentOrchestrator

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage app lifecycle"""
    logger.info("🚀 Initializing Blostem Activation Engine...")
    await init_event_bus()
    await init_session_manager()
    logger.info("✓ Event bus and session manager initialized")
    yield
    logger.info("Shutting down...")
    await close_event_bus()
    await close_session_manager()
    logger.info("✓ Cleanup complete")


app = FastAPI(
    title=settings.APP_NAME,
    description="Multi-agent activation velocity engine for Blostem",
    version="0.1.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Connected WebSocket clients ─────────────────────────────
connected_clients: dict[str, list[WebSocket]] = {}


# ─── Dependency ───────────────────────────────────────────────
def get_orchestrator() -> AgentOrchestrator:
    return AgentOrchestrator(get_event_bus(), get_session_manager())


# ─── Health Check ─────────────────────────────────────────────
@app.get("/health")
async def health_check():
    return {"status": "ok", "app": settings.APP_NAME, "version": "0.1.0"}


# ─── Activate Company ────────────────────────────────────────
@app.post("/api/activate/{company_id}")
async def activate_company(
    company_id: str,
    company_data: dict,
    orchestrator: AgentOrchestrator = Depends(get_orchestrator)
):
    """Trigger activation workflow for a company"""
    try:
        session_manager = get_session_manager()
        workflow_id = f"workflow-{company_id}-{uuid.uuid4().hex[:8]}"

        session = await session_manager.create_session(
            workflow_id=workflow_id,
            company_id=company_id,
            initial_data=company_data
        )

        logger.info(f"Starting workflow {workflow_id} for {company_data.get('name')}")

        # Execute workflow (runs sequentially through all 4 agents)
        result = await orchestrator.execute_workflow(
            workflow_id=workflow_id,
            session_id=session.session_id,
            company_data=company_data
        )

        return {
            "session_id": session.session_id,
            "workflow_id": workflow_id,
            "status": "completed",
            "result": {
                "blocker_analysis": result.get("blocker_analysis"),
                "outreach_message": result.get("outreach_message"),
                "compliance_result": result.get("compliance_result"),
                "timing_recommendation": result.get("timing_recommendation"),
                "errors": result.get("errors", [])
            }
        }

    except Exception as e:
        logger.error(f"Workflow execution failed: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


# ─── Workflow Status ──────────────────────────────────────────
@app.get("/api/workflow/{workflow_id}/session/{session_id}")
async def get_workflow_status(workflow_id: str, session_id: str):
    """Get current status of a workflow execution"""
    try:
        session_manager = get_session_manager()
        session = await session_manager.get_session(session_id)

        if not session:
            raise HTTPException(status_code=404, detail="Session not found")

        return {
            "session_id": session.session_id,
            "workflow_id": session.workflow_id,
            "state": session.state,
            "agents_completed": session.agents_completed,
            "agents_failed": session.agents_failed,
            "events": session.events,
            "last_updated": session.last_updated.isoformat()
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get workflow status: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


# ─── List Workflows ──────────────────────────────────────────
@app.get("/api/workflows")
async def list_workflows():
    """List all workflow sessions"""
    try:
        session_manager = get_session_manager()
        # In this limited memory store, we retrieve all sessions we have locally cached
        sessions = list(session_manager._sessions.values()) if session_manager._in_memory else []
        if not session_manager._in_memory and session_manager.redis:
            keys = await session_manager.redis.keys("session:*")
            raw_sessions = await session_manager.redis.mget(keys) if keys else []
            sessions = [json.loads(s) for s in raw_sessions if s]
            
        return {"workflows": sessions}
    except Exception as e:
        logger.error(f"Failed to list workflows: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ─── List Companies ──────────────────────────────────────────
@app.get("/api/companies")
async def list_companies():
    """Build mock list of companies from existing workflows"""
    # Simply grouping from workflow sessions for this demonstration
    workflows = await list_workflows()
    companies = []
    seen = set()
    for w in workflows.get("workflows", []):
        cid = w.get("company_id")
        if cid and cid not in seen:
            seen.add(cid)
            state = w.get("state", {})
            companies.append({
                "id": cid,
                "name": state.get("name", cid),
                "industry": state.get("industry", "Unknown"),
                "stage": state.get("funding_stage", "Unknown"),
                "status": "Active Workflow",
                "last_active": w.get("last_updated")
            })
    return {"companies": companies}

# ─── List Outreach Emails ──────────────────────────────────────────
@app.get("/api/outreach")
async def list_outreach_emails():
    """Extract generated email messages from workflows"""
    workflows = await list_workflows()
    emails = []
    for w in workflows.get("workflows", []):
        state = w.get("state", {})
        if "outreach_message" in w.get("state", {}):
            msg = state["outreach_message"]
            if msg:
                emails.append({
                    "company_id": w.get("company_id"),
                    "subject": msg.get("subject_line"),
                    "body": msg.get("body"),
                    "workflow_id": w.get("workflow_id"),
                    "generated_at": w.get("last_updated")
                })
    return {"outreach_emails": emails}


# ─── WebSocket for real-time events ──────────────────────────
@app.websocket("/ws/events")
async def websocket_events(websocket: WebSocket):
    """Real-time event streaming via WebSocket"""
    await websocket.accept()
    subscribed_channel = None

    try:
        event_bus = get_event_bus()

        async def forward_event(event: Event):
            """Forward events to this WebSocket client"""
            try:
                await websocket.send_json({
                    "type": "event",
                    "channel": subscribed_channel,
                    "data": event.to_dict()
                })
            except Exception:
                pass

        while True:
            data = await websocket.receive_json()

            if data.get("type") == "subscribe":
                channel = data.get("channel", "")
                subscribed_channel = channel
                logger.info(f"WebSocket subscribed to: {channel}")

                # Register callback on event bus
                await event_bus.subscribe(channel, forward_event)

                # Send confirmation
                await websocket.send_json({
                    "type": "subscribed",
                    "channel": channel
                })

    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected")
    except Exception as e:
        logger.error(f"WebSocket error: {str(e)}")
    finally:
        # Clean up subscription
        if subscribed_channel:
            try:
                event_bus = get_event_bus()
                event_bus.unsubscribe(subscribed_channel, forward_event)
            except Exception:
                pass


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "src.main:app",
        host=settings.API_HOST,
        port=settings.API_PORT,
        reload=True,
        log_level="info"
    )
