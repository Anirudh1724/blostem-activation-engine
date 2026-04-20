import json
import asyncio
from typing import Callable, Any, Dict, List, Optional
from datetime import datetime
from enum import Enum
import redis.asyncio as aioredis
from src.config.settings import settings


class EventType(str, Enum):
    """All event types in the system"""
    WORKFLOW_STARTED = "workflow.started"
    WORKFLOW_COMPLETED = "workflow.completed"
    WORKFLOW_FAILED = "workflow.failed"
    AGENT_STARTED = "agent.started"
    AGENT_COMPLETED = "agent.completed"
    AGENT_FAILED = "agent.failed"
    BLOCKER_DETECTED = "blocker.detected"
    BLOCKER_ANALYZED = "blocker.analyzed"
    OUTREACH_GENERATED = "outreach.generated"
    OUTREACH_FAILED = "outreach.failed"
    COMPLIANCE_CHECKED = "compliance.checked"
    COMPLIANCE_VIOLATION = "compliance.violation"
    TIMING_CALCULATED = "timing.calculated"
    MESSAGE_SENT = "message.sent"
    SESSION_CREATED = "session.created"
    SESSION_UPDATED = "session.updated"


class Event:
    """Represents a system event"""

    def __init__(
        self,
        event_type: EventType,
        data: Dict[str, Any],
        workflow_id: str,
        agent_name: str = None,
        timestamp: datetime = None
    ):
        self.event_type = event_type
        self.data = data
        self.workflow_id = workflow_id
        self.agent_name = agent_name
        self.timestamp = timestamp or datetime.utcnow()
        self.id = f"{workflow_id}-{event_type.value}-{self.timestamp.timestamp()}"

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "event_type": self.event_type.value,
            "data": self.data,
            "workflow_id": self.workflow_id,
            "agent_name": self.agent_name,
            "timestamp": self.timestamp.isoformat()
        }

    def to_json(self) -> str:
        return json.dumps(self.to_dict())


class EventBus:
    """
    Central event bus using Redis Pub/Sub.
    Falls back to in-memory if Redis is unavailable.
    """

    def __init__(self):
        self.redis: Optional[aioredis.Redis] = None
        self.subscriptions: Dict[str, List[Callable]] = {}
        self._in_memory_mode = False

    async def connect(self):
        """Initialize Redis connection, fall back to in-memory"""
        try:
            self.redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
            await self.redis.ping()
            self._in_memory_mode = False
        except Exception as e:
            print(f"⚠ Redis unavailable ({e}), using in-memory event bus")
            self.redis = None
            self._in_memory_mode = True

    async def disconnect(self):
        if self.redis:
            await self.redis.aclose()

    async def publish(self, event: Event):
        """Publish event — Redis if available, else in-memory callbacks"""
        event_json = event.to_json()

        # Always trigger in-memory subscriptions (used by WebSocket relay)
        for channel_pattern, callbacks in self.subscriptions.items():
            channel_to_match = f"workflow:{event.workflow_id}"
            if channel_pattern == channel_to_match or channel_pattern == "all_events":
                for callback in callbacks:
                    try:
                        await callback(event)
                    except Exception as e:
                        print(f"Callback error: {e}")

        # Also publish to Redis if available
        if self.redis and not self._in_memory_mode:
            try:
                channels = [
                    f"workflow:{event.workflow_id}",
                    f"event:{event.event_type.value}",
                    "all_events"
                ]
                if event.agent_name:
                    channels.append(f"agent:{event.agent_name}")
                for channel in channels:
                    await self.redis.publish(channel, event_json)
            except Exception:
                pass

    async def subscribe(self, channel_pattern: str, callback: Callable):
        if channel_pattern not in self.subscriptions:
            self.subscriptions[channel_pattern] = []
        self.subscriptions[channel_pattern].append(callback)

    def unsubscribe(self, channel_pattern: str, callback: Callable):
        if channel_pattern in self.subscriptions:
            self.subscriptions[channel_pattern] = [
                cb for cb in self.subscriptions[channel_pattern] if cb != callback
            ]


# Global instance
_event_bus: Optional[EventBus] = None


async def init_event_bus():
    global _event_bus
    _event_bus = EventBus()
    await _event_bus.connect()


async def close_event_bus():
    global _event_bus
    if _event_bus:
        await _event_bus.disconnect()


def get_event_bus() -> EventBus:
    global _event_bus
    if not _event_bus:
        raise RuntimeError("EventBus not initialized")
    return _event_bus
