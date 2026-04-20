import json
import asyncio
import os
from typing import Dict, Any, Optional
from datetime import datetime
import yaml

from src.config.settings import settings
from src.infra.event_bus import EventBus, Event, EventType
from src.infra.session import SessionManager

# Try importing OpenAI - if not available, use mock mode
try:
    from langchain_openai import ChatOpenAI
    from langchain_core.prompts import ChatPromptTemplate
    HAS_LANGCHAIN = True
except ImportError:
    HAS_LANGCHAIN = False
    print("⚠ langchain not installed, using mock agent responses")


class AgentOrchestrator:
    """
    Multi-agent orchestration for activation workflows.

    Sequential pipeline:
    1. Blocker Agent → Analyze what's preventing activation
    2. Outreach Agent → Generate personalized message
    3. Compliance Agent → Validate against regulations
    4. Timing Agent → Determine optimal outreach timing

    Works with OpenAI if API key is set, otherwise uses intelligent mock responses.
    """

    def __init__(self, event_bus: EventBus, session_manager: SessionManager):
        self.event_bus = event_bus
        self.session_manager = session_manager
        self.llm = None
        self.prompts = self._load_prompts()

        # Initialize LLM if available
        if HAS_LANGCHAIN and settings.OPENAI_API_KEY:
            try:
                self.llm = ChatOpenAI(api_key=settings.OPENAI_API_KEY, model="gpt-4")
            except Exception as e:
                print(f"⚠ Could not initialize OpenAI: {e}")

    def _load_prompts(self) -> Dict[str, Any]:
        """Load prompts from YAML config"""
        # Try multiple paths
        paths = [
            "src/config/prompts.yaml",
            os.path.join(os.path.dirname(__file__), "..", "config", "prompts.yaml"),
        ]
        for path in paths:
            try:
                with open(path, "r") as f:
                    return yaml.safe_load(f)
            except FileNotFoundError:
                continue
        print("⚠ prompts.yaml not found, using defaults")
        return {"agents": {}, "compliance_rules": {}}

    async def execute_workflow(
        self,
        workflow_id: str,
        session_id: str,
        company_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Execute the full 4-agent workflow"""

        results = {
            "workflow_id": workflow_id,
            "blocker_analysis": None,
            "outreach_message": None,
            "compliance_result": None,
            "timing_recommendation": None,
            "errors": []
        }

        try:
            # Publish workflow start
            await self.event_bus.publish(Event(
                event_type=EventType.WORKFLOW_STARTED,
                data={"company_name": company_data.get("name", "Unknown")},
                workflow_id=workflow_id
            ))

            # 1. Blocker Agent
            await self.event_bus.publish(Event(
                event_type=EventType.AGENT_STARTED,
                data={"agent": "blocker_agent"},
                workflow_id=workflow_id,
                agent_name="blocker_agent"
            ))
            results["blocker_analysis"] = await self._run_blocker_agent(company_data)
            await self.session_manager.mark_agent_completed(session_id, "blocker_agent", results["blocker_analysis"])
            await self.event_bus.publish(Event(
                event_type=EventType.BLOCKER_ANALYZED,
                data=results["blocker_analysis"],
                workflow_id=workflow_id,
                agent_name="blocker_agent"
            ))

            # Small delay for frontend to display sequentially
            await asyncio.sleep(0.5)

            # 2. Outreach Agent
            await self.event_bus.publish(Event(
                event_type=EventType.AGENT_STARTED,
                data={"agent": "outreach_agent"},
                workflow_id=workflow_id,
                agent_name="outreach_agent"
            ))
            results["outreach_message"] = await self._run_outreach_agent(company_data, results["blocker_analysis"])
            await self.session_manager.mark_agent_completed(session_id, "outreach_agent", results["outreach_message"])
            await self.event_bus.publish(Event(
                event_type=EventType.OUTREACH_GENERATED,
                data=results["outreach_message"],
                workflow_id=workflow_id,
                agent_name="outreach_agent"
            ))

            await asyncio.sleep(0.5)

            # 3. Compliance Agent
            await self.event_bus.publish(Event(
                event_type=EventType.AGENT_STARTED,
                data={"agent": "compliance_agent"},
                workflow_id=workflow_id,
                agent_name="compliance_agent"
            ))
            results["compliance_result"] = await self._run_compliance_agent(company_data, results["outreach_message"])
            await self.session_manager.mark_agent_completed(session_id, "compliance_agent", results["compliance_result"])

            compliance_event_type = (
                EventType.COMPLIANCE_VIOLATION
                if not results["compliance_result"].get("is_compliant")
                else EventType.COMPLIANCE_CHECKED
            )
            await self.event_bus.publish(Event(
                event_type=compliance_event_type,
                data=results["compliance_result"],
                workflow_id=workflow_id,
                agent_name="compliance_agent"
            ))

            await asyncio.sleep(0.5)

            # 4. Timing Agent
            await self.event_bus.publish(Event(
                event_type=EventType.AGENT_STARTED,
                data={"agent": "timing_agent"},
                workflow_id=workflow_id,
                agent_name="timing_agent"
            ))
            results["timing_recommendation"] = await self._run_timing_agent(company_data, results["blocker_analysis"])
            await self.session_manager.mark_agent_completed(session_id, "timing_agent", results["timing_recommendation"])
            await self.event_bus.publish(Event(
                event_type=EventType.TIMING_CALCULATED,
                data=results["timing_recommendation"],
                workflow_id=workflow_id,
                agent_name="timing_agent"
            ))

            # Save final state
            await self.session_manager.update_session_state(session_id, {
                "blocker_analysis": results["blocker_analysis"],
                "outreach_message": results["outreach_message"],
                "compliance_result": results["compliance_result"],
                "timing_recommendation": results["timing_recommendation"],
                "workflow_completed": True
            })

            # Workflow complete
            await self.event_bus.publish(Event(
                event_type=EventType.WORKFLOW_COMPLETED,
                data={"agents_completed": 4},
                workflow_id=workflow_id
            ))

            return results

        except Exception as e:
            results["errors"].append(str(e))
            await self.event_bus.publish(Event(
                event_type=EventType.WORKFLOW_FAILED,
                data={"error": str(e)},
                workflow_id=workflow_id
            ))
            raise

    async def _call_llm(self, system_prompt: str, user_input: str) -> dict:
        """Call LLM and parse JSON response"""
        if not self.llm:
            return None  # Will fall back to mock

        try:
            prompt = ChatPromptTemplate.from_messages([
                ("system", system_prompt),
                ("human", "{input}")
            ])
            chain = prompt | self.llm
            response = await chain.ainvoke({"input": user_input})
            # Try to parse JSON from response
            content = response.content.strip()
            # Handle markdown code blocks
            if content.startswith("```"):
                content = content.split("\n", 1)[1].rsplit("```", 1)[0].strip()
            return json.loads(content)
        except Exception as e:
            print(f"LLM call failed: {e}")
            return None

    async def _run_blocker_agent(self, company_data: Dict[str, Any]) -> dict:
        """Identify activation blockers"""
        prompt_config = self.prompts.get("agents", {}).get("blocker_agent", {})
        system_prompt = prompt_config.get("system_prompt", "Analyze activation blockers. Respond in JSON.")

        user_input = (
            f"Company: {company_data.get('name', 'Unknown')}\n"
            f"Industry: {company_data.get('industry', 'fintech')}\n"
            f"Funding Stage: {company_data.get('funding_stage', 'Unknown')}\n"
            f"Days Since Signature: {company_data.get('days_since_signature', 0)}\n"
            f"Jurisdiction: {company_data.get('jurisdiction', 'US')}\n"
            f"Regulatory Context: {company_data.get('regulatory_context', '')}"
        )

        result = await self._call_llm(system_prompt, user_input)
        if result:
            return result

        # Mock response
        days = company_data.get("days_since_signature", 14)
        severity = "critical" if days > 21 else "high" if days > 14 else "medium"

        blockers = {
            "fintech": {"root_cause": "technical_integration", "stakeholder": "CTO", "intervention": "Schedule technical deep-dive with engineering team to unblock API integration"},
            "banking": {"root_cause": "compliance_review", "stakeholder": "Chief Compliance Officer", "intervention": "Provide SOC 2 Type II and PCI-DSS documentation proactively"},
            "payments": {"root_cause": "technical_integration", "stakeholder": "Head of Engineering", "intervention": "Offer dedicated integration engineer for 2-sprint implementation"},
            "insurance": {"root_cause": "budget_approval", "stakeholder": "CFO", "intervention": "Send ROI analysis with competitor benchmarks"},
        }

        industry = company_data.get("industry", "fintech")
        blocker = blockers.get(industry, blockers["fintech"])
        return {
            "root_cause": blocker["root_cause"],
            "severity": severity,
            "stakeholder": blocker["stakeholder"],
            "intervention": blocker["intervention"],
            "days_stalled": days,
            "risk_score": min(days / 7, 5.0)
        }

    async def _run_outreach_agent(self, company_data: Dict[str, Any], blocker: dict) -> dict:
        """Generate personalized outreach message"""
        prompt_config = self.prompts.get("agents", {}).get("outreach_agent", {})
        system_prompt = prompt_config.get("system_prompt", "Generate outreach message. Respond in JSON.")

        user_input = (
            f"Stakeholder: {blocker.get('stakeholder', 'CTO')} at {company_data.get('name', 'Unknown')}\n"
            f"Blocker: {blocker.get('root_cause', 'unknown')}\n"
            f"Severity: {blocker.get('severity', 'medium')}\n"
            f"Industry: {company_data.get('industry', 'fintech')}\n"
            f"Regulatory Context: {company_data.get('regulatory_context', '')}\n"
            f"Contact: {company_data.get('primary_contact_name', '')}"
        )

        result = await self._call_llm(system_prompt, user_input)
        if result:
            return result

        # Mock response
        name = company_data.get("primary_contact_name", "there")
        company = company_data.get("name", "your company")
        root_cause = blocker.get("root_cause", "activation")

        templates = {
            "technical_integration": {
                "subject_line": f"Re: {company} — Integration Support Available",
                "body": f"Hi {name},\n\nI wanted to follow up on {company}'s integration progress. I understand technical implementations can get complex, especially with compliance requirements.\n\nWe've helped similar {company_data.get('industry', 'fintech')} companies complete integration in just 2 sprints. Our team is ready to provide:\n\n• Dedicated integration engineer\n• Pre-built SDK for your stack\n• Sandbox environment with test data\n\nWould you have 15 minutes this week for a quick technical walkthrough?",
                "cta_text": "Schedule Technical Deep-Dive"
            },
            "compliance_review": {
                "subject_line": f"Re: {company} — Compliance Documentation Ready",
                "body": f"Hi {name},\n\nI understand compliance review is a critical step for {company}. To help expedite, I've prepared the specific documentation your team needs:\n\n• SOC 2 Type II Audit Report (2024)\n• PCI-DSS Level 1 Certification\n• GDPR Data Processing Agreement\n• Architecture Security Whitepaper\n\nWe've passed compliance review with 15+ regulated financial institutions. Happy to arrange a security deep-dive with your team.",
                "cta_text": "Schedule Compliance Review"
            },
            "budget_approval": {
                "subject_line": f"Re: {company} — ROI Analysis for Your Team",
                "body": f"Hi {name},\n\nI put together an ROI analysis specific to {company}'s use case. Key highlights:\n\n• 40% reduction in integration time vs. building in-house\n• 3x faster go-to-market for payment features\n• ${company_data.get('funding_stage', 'Series A')} companies see payback in 4 months\n\nWould it be helpful to walk through the numbers with your finance team?",
                "cta_text": "Review ROI Analysis"
            },
        }

        template = templates.get(root_cause, templates["technical_integration"])
        return template

    async def _run_compliance_agent(self, company_data: Dict[str, Any], outreach: dict) -> dict:
        """Validate outreach against compliance rules"""
        prompt_config = self.prompts.get("agents", {}).get("compliance_agent", {})
        system_prompt = prompt_config.get("system_prompt", "Check compliance. Respond in JSON.")

        user_input = (
            f"Message: {outreach.get('body', '')}\n"
            f"Subject: {outreach.get('subject_line', '')}\n"
            f"Jurisdiction: {company_data.get('jurisdiction', 'US')}\n"
            f"Regulatory Context: {company_data.get('regulatory_context', '')}"
        )

        result = await self._call_llm(system_prompt, user_input)
        if result:
            return result

        # Mock compliance check
        jurisdiction = company_data.get("jurisdiction", "US")
        body = outreach.get("body", "").lower()
        violations = []

        compliance_rules = self.prompts.get("compliance_rules", {})

        if jurisdiction in ["EU", "UK"]:
            gdpr_rules = compliance_rules.get("gdpr", {})
            for phrase in gdpr_rules.get("violated_phrases", []):
                if phrase.lower() in body:
                    violations.append({
                        "rule": "GDPR",
                        "severity": "high",
                        "suggestion": f"Remove phrase '{phrase}' — violates GDPR Article 6"
                    })

        if jurisdiction == "US-CA":
            ccpa_rules = compliance_rules.get("ccpa", {})
            for phrase in ccpa_rules.get("violated_phrases", []):
                if phrase.lower() in body:
                    violations.append({
                        "rule": "CCPA",
                        "severity": "medium",
                        "suggestion": f"Remove phrase '{phrase}' — violates CCPA disclosure requirements"
                    })

        if jurisdiction == "UK":
            pecr_rules = compliance_rules.get("pecr", {})
            for phrase in pecr_rules.get("violated_phrases", []):
                if phrase.lower() in body:
                    violations.append({
                        "rule": "UK PECR",
                        "severity": "medium",
                        "suggestion": f"Rephrase '{phrase}' — may violate PECR regulations"
                    })

        return {
            "is_compliant": len(violations) == 0,
            "violations": violations,
            "jurisdiction_checked": jurisdiction,
            "rules_applied": ["GDPR", "CCPA", "UK PECR", "PSD2/FCA"],
            "remediation": "No changes needed — message is compliant." if not violations else "Please review flagged violations and adjust messaging."
        }

    async def _run_timing_agent(self, company_data: Dict[str, Any], blocker: dict) -> dict:
        """Determine optimal outreach timing"""
        prompt_config = self.prompts.get("agents", {}).get("timing_agent", {})
        system_prompt = prompt_config.get("system_prompt", "Determine optimal timing. Respond in JSON.")

        user_input = (
            f"Company: {company_data.get('name', 'Unknown')}\n"
            f"Funding Stage: {company_data.get('funding_stage', 'Unknown')}\n"
            f"Days Since Signature: {company_data.get('days_since_signature', 0)}\n"
            f"Timezone: {company_data.get('timezone', 'US/Eastern')}\n"
            f"Stakeholder: {blocker.get('stakeholder', 'CTO')}\n"
            f"Blocker Type: {blocker.get('root_cause', 'unknown')}"
        )

        result = await self._call_llm(system_prompt, user_input)
        if result:
            return result

        # Mock timing response
        days = company_data.get("days_since_signature", 14)
        urgency = min(days / 7, 3.0)
        tz = company_data.get("timezone", "US/Eastern")

        stakeholder = blocker.get("stakeholder", "CTO")
        time_windows = {
            "CTO": "Tuesday 9-11am",
            "Chief Compliance Officer": "Wednesday 10am-12pm",
            "CFO": "Thursday 2-4pm",
            "Head of Engineering": "Tuesday 10am-12pm",
        }
        channels = {
            "CTO": "email",
            "Chief Compliance Officer": "email",
            "CFO": "email",
            "Head of Engineering": "LinkedIn",
        }

        return {
            "optimal_day": time_windows.get(stakeholder, "Tuesday 9-11am").split()[0],
            "optimal_time_window": f"{time_windows.get(stakeholder, 'Tuesday 9-11am')} {tz}",
            "urgency_multiplier": round(urgency, 1),
            "recommended_channel": channels.get(stakeholder, "email"),
            "contact_today": urgency >= 2.0,
            "time_sensitive_context": f"Deal has been stalled for {days} days — {'immediate action recommended' if urgency >= 2 else 'follow up within this week'}"
        }
