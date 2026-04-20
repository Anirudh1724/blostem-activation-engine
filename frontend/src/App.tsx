import { useState } from 'react';
import { useWorkflowStore } from './store/workflow';
import { useWebSocket } from './hooks/useWebSocket';
import Sidebar from './components/Sidebar';
import ActivationForm from './components/ActivationForm';
import AgentCards from './components/AgentCards';
import EventTimeline from './components/EventTimeline';
import OutreachPreview from './components/OutreachPreview';
import CompliancePanel from './components/CompliancePanel';
import StatsRow from './components/StatsRow';
import { DataViews } from './components/DataViews';
import { OutreachView } from './components/OutreachView';

function App() {
  const { activeWorkflowId, workflows } = useWorkflowStore();
  const activeWorkflow = activeWorkflowId ? workflows[activeWorkflowId] : null;
  const { isConnected } = useWebSocket(activeWorkflowId);
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="app-shell">
      <Sidebar workflow={activeWorkflow} isConnected={isConnected} activeTab={activeTab} onSetActiveTab={setActiveTab} />

      <div className="main">
        {/* Page Header */}
        <header className="page-header">
          <div className="page-header__left">
            <h1>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h1>
            <p>Welcome back! Here's what's happening with your AI-powered system.</p>
          </div>
          <div className="page-header__actions">
            {activeWorkflow && activeTab === 'dashboard' && (
              <span className={`badge badge--${activeWorkflow.status}`}>
                <span className={`badge__dot ${activeWorkflow.status === 'running' ? 'badge__dot--pulse' : ''}`} />
                {activeWorkflow.status.charAt(0).toUpperCase() + activeWorkflow.status.slice(1)}
              </span>
            )}
          </div>
        </header>

        {/* Page Content */}
        <div className="page-content">
          {activeTab === 'outreach' ? (
             <OutreachView />
          ) : (
             <DataViews activeTab={activeTab} />
          )}

          {activeTab === 'dashboard' && (
            <>
              {/* Stats Row */}
              {activeWorkflow && <StatsRow workflow={activeWorkflow} />}

              {/* Activation Form */}
              <div className="section-card animate-in">
                <div className="section-card__header">
                  <div>
                    <div className="section-card__title">⚡ New Activation</div>
                    <div className="section-card__subtitle">Enter company details to trigger the 4-agent orchestration pipeline</div>
                  </div>
                </div>
                <div className="section-card__body">
                  <ActivationForm />
                </div>
              </div>

              {/* Agent Pipeline */}
              {activeWorkflow && (
                <div className="section-card animate-in">
                  <div className="section-card__header">
                    <div>
                      <div className="section-card__title">Agent Pipeline</div>
                      <div className="section-card__subtitle">Sequential multi-agent workflow execution status</div>
                    </div>
                    <span className="badge badge--completed">
                      {activeWorkflow.agents_completed?.length || 0}/4 complete
                    </span>
                  </div>
                  <div className="section-card__body">
                    <AgentCards workflow={activeWorkflow} />
                  </div>
                </div>
              )}

              {/* Bottom: Timeline + Results */}
              {activeWorkflow && (activeWorkflow.events.length > 0 || activeWorkflow.outreach_message || activeWorkflow.compliance_result) && (
                <div className="split-layout">
                  {/* Activity Timeline */}
                  <div className="section-card animate-in">
                    <div className="section-card__header">
                      <div>
                        <div className="section-card__title">Recent Activity</div>
                        <div className="section-card__subtitle">Latest events from your agent pipeline</div>
                      </div>
                    </div>
                    <div className="section-card__body">
                      <EventTimeline events={activeWorkflow.events} />
                    </div>
                  </div>

                  {/* Results */}
                  <div className="stack">
                    {activeWorkflow.outreach_message && (
                      <OutreachPreview message={activeWorkflow.outreach_message} />
                    )}
                    {activeWorkflow.compliance_result && (
                      <CompliancePanel result={activeWorkflow.compliance_result} />
                    )}
                  </div>
                </div>
              )}

              {/* Empty State */}
              {!activeWorkflow && (
                <div className="section-card animate-in">
                  <div className="empty">
                    <div className="empty__icon">📋</div>
                    <div className="empty__title">No Active Workflow</div>
                    <div className="empty__desc">
                      Fill in the company details above and click "Activate Company" to trigger the 4-agent orchestration pipeline.
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
