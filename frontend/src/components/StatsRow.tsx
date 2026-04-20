import { WorkflowState } from '../store/workflow';

interface StatsRowProps {
  workflow: WorkflowState;
}

export default function StatsRow({ workflow }: StatsRowProps) {
  const agentsCompleted = workflow.agents_completed?.length || 0;

  return (
    <div className="stats-grid animate-in">
      <div className="stat-card">
        <div className="stat-card__info">
          <div className="stat-card__label">Agents Completed</div>
          <div className="stat-card__value">{agentsCompleted}</div>
          <div className={`stat-card__sub ${agentsCompleted === 4 ? 'stat-card__sub--green' : 'stat-card__sub--orange'}`}>
            {agentsCompleted === 4 ? '✓ All agents done' : `${4 - agentsCompleted} remaining`}
          </div>
        </div>
        <div className="stat-card__icon stat-card__icon--blue">🤖</div>
      </div>

      <div className="stat-card">
        <div className="stat-card__info">
          <div className="stat-card__label">Events Fired</div>
          <div className="stat-card__value">{workflow.events?.length || 0}</div>
          <div className="stat-card__sub stat-card__sub--green">Real-time stream</div>
        </div>
        <div className="stat-card__icon stat-card__icon--green">📡</div>
      </div>

      <div className="stat-card">
        <div className="stat-card__info">
          <div className="stat-card__label">Errors</div>
          <div className="stat-card__value">{workflow.errors?.length || 0}</div>
          <div className={`stat-card__sub ${(workflow.errors?.length || 0) > 0 ? 'stat-card__sub--red' : 'stat-card__sub--green'}`}>
            {(workflow.errors?.length || 0) === 0 ? '✓ Clean run' : 'Needs attention'}
          </div>
        </div>
        <div className="stat-card__icon stat-card__icon--orange">⚠️</div>
      </div>

      <div className="stat-card">
        <div className="stat-card__info">
          <div className="stat-card__label">Workflow Status</div>
          <div className="stat-card__value" style={{ fontSize: '1.3rem' }}>
            {workflow.status.charAt(0).toUpperCase() + workflow.status.slice(1)}
          </div>
          <div className="stat-card__sub stat-card__sub--green">
            ID: {workflow.session_id?.substring(0, 8) || '—'}
          </div>
        </div>
        <div className="stat-card__icon stat-card__icon--purple">📊</div>
      </div>
    </div>
  );
}
