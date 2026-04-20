interface EventTimelineProps {
  events: Array<Record<string, unknown>>;
}

const dotColors: Record<string, string> = {
  'workflow.started': 'blue',
  'workflow.completed': 'green',
  'workflow.failed': 'red',
  'agent.failed': 'red',
  'blocker.analyzed': 'orange',
  'outreach.generated': 'blue',
  'compliance.checked': 'green',
  'compliance.violation': 'red',
  'timing.calculated': 'orange',
};

const labels: Record<string, string> = {
  'workflow.started': 'Workflow Started',
  'workflow.completed': 'Workflow Completed',
  'workflow.failed': 'Workflow Failed',
  'agent.failed': 'Agent Failed',
  'blocker.analyzed': 'Blocker Analyzed',
  'outreach.generated': 'Outreach Generated',
  'compliance.checked': 'Compliance Passed',
  'compliance.violation': 'Compliance Violation',
  'timing.calculated': 'Timing Calculated',
};

export default function EventTimeline({ events }: EventTimelineProps) {
  if (!events || events.length === 0) {
    return (
      <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        Waiting for events…
      </div>
    );
  }

  return (
    <div className="activity-list">
      {events.map((event, i) => {
        const type = (event.event_type as string) || '';
        const color = dotColors[type] || 'blue';
        const label = labels[type] || type;
        const ts = event.timestamp as string;
        const agent = event.agent_name as string;

        return (
          <div key={i} className="activity-item animate-in">
            <div className={`activity-dot activity-dot--${color}`} />
            <div className="activity-body">
              <div className="activity-title">{label}</div>
              <div className="activity-time">
                {agent && <span>{agent} · </span>}
                {ts && new Date(ts).toLocaleTimeString()}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
