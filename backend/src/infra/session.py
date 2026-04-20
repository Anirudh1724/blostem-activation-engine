import json
import uuid
from datetime import datetime
from typing import Dict, Any, Optional
import redis.asyncio as aioredis
from src.config.settings import settings


class Session:
    """Represents a workflow session with state"""

    def __init__(self, workflow_id: str, company_id: str, data: Dict[str, Any] = None):
        self.session_id = str(uuid.uuid4())
        self.workflow_id = workflow_id
        self.company_id = company_id
        self.created_at = datetime.utcnow()
        self.last_updated = datetime.utcnow()
        self.state = data or {}
        self.agents_completed = []
        self.agents_failed = []
        self.events = []

    def to_dict(self) -> Dict[str, Any]:
        return {
            "session_id": self.session_id,
            "workflow_id": self.workflow_id,
            "company_id": self.company_id,
            "created_at": self.created_at.isoformat(),
            "last_updated": self.last_updated.isoformat(),
            "state": self.state,
            "agents_completed": self.agents_completed,
            "agents_failed": self.agents_failed,
            "events": self.events
        }

    @staticmethod
    def from_dict(data: Dict[str, Any]) -> "Session":
        session = Session(
            workflow_id=data["workflow_id"],
            company_id=data["company_id"],
            data=data.get("state", {})
        )
        session.session_id = data["session_id"]
        session.created_at = datetime.fromisoformat(data["created_at"])
        session.last_updated = datetime.fromisoformat(data["last_updated"])
        session.agents_completed = data.get("agents_completed", [])
        session.agents_failed = data.get("agents_failed", [])
        session.events = data.get("events", [])
        return session


class SessionManager:
    """
    Manages workflow sessions.
    Uses Redis if available, falls back to in-memory dict.
    """

    def __init__(self):
        self.redis: Optional[aioredis.Redis] = None
        self._sessions: Dict[str, dict] = {}  # in-memory fallback
        self._in_memory = False

    async def connect(self):
        try:
            self.redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
            await self.redis.ping()
            self._in_memory = False
        except Exception as e:
            print(f"⚠ Redis unavailable ({e}), using in-memory sessions")
            self.redis = None
            self._in_memory = True

    async def disconnect(self):
        if self.redis:
            await self.redis.aclose()

    async def create_session(self, workflow_id: str, company_id: str, initial_data: Dict[str, Any] = None) -> Session:
        session = Session(workflow_id, company_id, initial_data)
        await self._save_session(session)
        return session

    async def get_session(self, session_id: str) -> Optional[Session]:
        if self._in_memory:
            data = self._sessions.get(f"session:{session_id}")
            if not data:
                return None
            return Session.from_dict(data)

        if not self.redis:
            return None
        raw = await self.redis.get(f"session:{session_id}")
        if not raw:
            return None
        await self.redis.expire(f"session:{session_id}", settings.SESSION_TTL_SECONDS)
        return Session.from_dict(json.loads(raw))

    async def _save_session(self, session: Session):
        session.last_updated = datetime.utcnow()
        key = f"session:{session.session_id}"
        value = session.to_dict()

        if self._in_memory:
            self._sessions[key] = value
            return

        if self.redis:
            await self.redis.setex(key, settings.SESSION_TTL_SECONDS, json.dumps(value))

    async def update_session_state(self, session_id: str, updates: Dict[str, Any]) -> Optional[Session]:
        session = await self.get_session(session_id)
        if not session:
            return None
        session.state.update(updates)
        await self._save_session(session)
        return session

    async def mark_agent_completed(self, session_id: str, agent_name: str, result: Dict[str, Any]) -> Optional[Session]:
        session = await self.get_session(session_id)
        if not session:
            return None
        session.agents_completed.append(agent_name)
        session.state[f"{agent_name}_result"] = result
        await self._save_session(session)
        return session

    async def mark_agent_failed(self, session_id: str, agent_name: str, error: str) -> Optional[Session]:
        session = await self.get_session(session_id)
        if not session:
            return None
        session.agents_failed.append({"agent": agent_name, "error": error, "timestamp": datetime.utcnow().isoformat()})
        await self._save_session(session)
        return session

    async def delete_session(self, session_id: str):
        key = f"session:{session_id}"
        if self._in_memory:
            self._sessions.pop(key, None)
        elif self.redis:
            await self.redis.delete(key)


# Global instance
_session_manager: Optional[SessionManager] = None


async def init_session_manager():
    global _session_manager
    _session_manager = SessionManager()
    await _session_manager.connect()


async def close_session_manager():
    global _session_manager
    if _session_manager:
        await _session_manager.disconnect()


def get_session_manager() -> SessionManager:
    global _session_manager
    if not _session_manager:
        raise RuntimeError("SessionManager not initialized")
    return _session_manager
