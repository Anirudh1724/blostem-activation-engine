import { WorkflowState } from '../store/workflow';

interface AgentCardsProps {
  workflow: WorkflowState | null;
}

const agents = [
  { key: 'blocker_agent', name: 'Blocker Detection', icon: '🔍', color: 'red', desc: 'Identifies root cause of activation delay', resultKey: 'blocker_analysis' },
  { key: 'outreach_agent', name: 'Outreach Generator', icon: '✉️', color: 'blue', desc: 'Creates personalized stakeholder message', resultKey: 'outreach_message' },
  { key: 'compliance_agent', name: 'Compliance Audit', icon: '🛡️', color: 'green', desc: 'Validates against GDPR, CCPA, PSD2', resultKey: 'compliance_result' },
  { key: 'timing_agent', name: 'Timing Optimizer', icon: '⏱️', color: 'orange', desc: 'Calculates best outreach window', resultKey: 'timing_recommendation' },
];

export default function AgentCards({ workflow }: AgentCardsProps) {
  const getStatus = (key: string): 'idle' | 'running' | 'completed' | 'failed' => {
    if (!workflow) return 'idle';
    if (workflow.agents_completed?.includes(key)) return 'completed';
    const failed = workflow.agents_failed || [];
    if (failed.some((f: string | Record<string, unknown>) =>
      typeof f === 'string' ? f === key : (f as Record<string, unknown>).agent === key
    )) return 'failed';
    if (workflow.status === 'running') {
      const idx = agents.findIndex((a) => a.key === key);
      if (idx === (workflow.agents_completed?.length || 0)) return 'running';
    }
    return 'idle';
  };

  const statusLabels: Record<string, string> = {
    idle: 'Waiting', running: 'Processing…', completed: 'Complete', failed: 'Failed',
  };

  return (
    <div className="agent-list">
      {agents.map((agent) => {
        const status = getStatus(agent.key);
        const result = workflow
          ? (workflow as unknown as Record<string, unknown>)[agent.resultKey] as Record<string, unknown> | null
          : null;

        // Build a clean summary line from result
        let summary = agent.desc;
        if (result) {
          const entries = Object.entries(result).slice(0, 3);
          summary = entries.map(([k, v]) => {
            const val = typeof v === 'string' ? v : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : JSON.stringify(v);
            return `${k.replace(/_/g, ' ')}: ${val.length > 40 ? val.substring(0, 40) + '…' : val}`;
          }).join(' · ');
        }

        return (
          <div key={agent.key} className="agent-row">
            <div className={`agent-row__icon agent-row__icon--${agent.color}`}>{agent.icon}</div>
            <div className="agent-row__info">
              <div className="agent-row__name">{agent.name}</div>
              <div className="agent-row__desc">{summary}</div>
            </div>
            <span className={`badge badge--${status}`}>
              <span className={`badge__dot ${status === 'running' ? 'badge__dot--pulse' : ''}`} />
              {statusLabels[status]}
            </span>
          </div>
        );
      })}
    </div>
  );
}
