import { WorkflowState } from '../store/workflow';

interface SidebarProps {
  workflow: WorkflowState | null;
  isConnected: boolean;
  activeTab: string;
  onSetActiveTab: (tab: string) => void;
}

export default function Sidebar({ workflow, isConnected, activeTab, onSetActiveTab }: SidebarProps) {
  const agentsCompleted = workflow?.agents_completed?.length || 0;
  const totalEvents = workflow?.events?.length || 0;
  const errors = workflow?.errors?.length || 0;

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar__brand">
        <div className="sidebar__logo">B</div>
        <div>
          <div className="sidebar__brand-name">Blostem</div>
          <div className="sidebar__brand-label">Activation Engine</div>
        </div>
      </div>

      {/* Main Nav */}
      <div className="sidebar__section">
        <ul className="sidebar__nav">
          <li className={`sidebar__nav-item ${activeTab === 'dashboard' ? 'sidebar__nav-item--active' : ''}`} onClick={() => onSetActiveTab('dashboard')}>
            Dashboard
          </li>
          <li className={`sidebar__nav-item ${activeTab === 'workflows' ? 'sidebar__nav-item--active' : ''}`} onClick={() => onSetActiveTab('workflows')}>
            Workflows
            {totalEvents > 0 && <span className="sidebar__nav-badge">{totalEvents}</span>}
          </li>
          <li className={`sidebar__nav-item ${activeTab === 'companies' ? 'sidebar__nav-item--active' : ''}`} onClick={() => onSetActiveTab('companies')}>
            Companies
          </li>
          <li className={`sidebar__nav-item ${activeTab === 'outreach' ? 'sidebar__nav-item--active' : ''}`} onClick={() => onSetActiveTab('outreach')}>
            Outreach
          </li>
        </ul>
      </div>

      {/* Footer */}
      <div className="sidebar__footer">
        <span className={`sidebar__status-dot ${isConnected ? 'sidebar__status-dot--online' : 'sidebar__status-dot--offline'}`} />
        <span className="sidebar__status-text">{isConnected ? 'System Online' : 'Disconnected'}</span>
      </div>
    </aside>
  );
}
