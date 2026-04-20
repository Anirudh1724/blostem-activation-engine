import { useState } from 'react';
import { apiClient, CompanyData } from '../lib/api';
import { useWorkflowStore } from '../store/workflow';

export default function ActivationForm() {
  const { createWorkflow, setWorkflowStatus, updateWorkflowState } = useWorkflowStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<CompanyData>({
    name: '',
    industry: 'fintech',
    funding_stage: 'Series A',
    days_since_signature: 14,
    primary_contact_name: '',
    jurisdiction: 'EU',
    regulatory_context: 'PSD2, GDPR',
    timezone: 'US/Eastern',
    execution_mode: 'auto',
    scheduled_time: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'days_since_signature' ? parseInt(value) || 0 : value,
    }));
  };

  const handleRadio = (mode: 'auto' | 'schedule') => {
    setFormData(prev => ({ ...prev, execution_mode: mode }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    setLoading(true);
    setError(null);

    try {
      const companyId = formData.name.toLowerCase().replace(/\s+/g, '-');
      const response = await apiClient.activateCompany(companyId, formData);

      // Create workflow in store
      createWorkflow(response.workflow_id, response.session_id, companyId);

      // Update with the full result from the API response
      const result = response.result as Record<string, unknown>;
      updateWorkflowState(response.workflow_id, {
        blocker_analysis: (result?.blocker_analysis as Record<string, unknown>) || null,
        outreach_message: (result?.outreach_message as Record<string, unknown>) || null,
        compliance_result: (result?.compliance_result as Record<string, unknown>) || null,
        timing_recommendation: (result?.timing_recommendation as Record<string, unknown>) || null,
        agents_completed: ['blocker_agent', 'outreach_agent', 'compliance_agent', 'timing_agent'],
        status: response.status === 'completed' ? 'completed' : 'failed',
        events: [
          { event_type: 'workflow.started', timestamp: new Date().toISOString(), data: { company_name: formData.name } },
          { event_type: 'blocker.analyzed', timestamp: new Date().toISOString(), agent_name: 'blocker_agent', data: result?.blocker_analysis || {} },
          { event_type: 'outreach.generated', timestamp: new Date().toISOString(), agent_name: 'outreach_agent', data: result?.outreach_message || {} },
          { event_type: 'compliance.checked', timestamp: new Date().toISOString(), agent_name: 'compliance_agent', data: result?.compliance_result || {} },
          { event_type: 'timing.calculated', timestamp: new Date().toISOString(), agent_name: 'timing_agent', data: result?.timing_recommendation || {} },
          { event_type: 'workflow.completed', timestamp: new Date().toISOString(), data: { agents_completed: 4 } },
        ]
      });

      setWorkflowStatus(response.workflow_id, 'completed');

    } catch (err: unknown) {
      console.error('Activation failed:', err);
      const message = err instanceof Error ? err.message : 'Failed to connect to backend. Is it running on port 8000?';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <div style={{
          padding: 'var(--space-3) var(--space-4)',
          background: 'var(--danger-bg)',
          border: '1px solid var(--danger-border)',
          borderRadius: 'var(--radius-md)',
          color: 'var(--danger)',
          fontSize: '0.85rem',
          fontWeight: 500,
          marginBottom: 'var(--space-4)',
        }}>
          ⚠ {error}
        </div>
      )}
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="company-name">Company Name</label>
          <input id="company-name" className="form-input" type="text" name="name" placeholder="Acme Bank" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="contact-name">Primary Contact</label>
          <input id="contact-name" className="form-input" type="text" name="primary_contact_name" placeholder="John Doe" value={formData.primary_contact_name} onChange={handleChange} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="industry">Industry</label>
          <select id="industry" className="form-select" name="industry" value={formData.industry} onChange={handleChange}>
            <option value="fintech">Fintech</option>
            <option value="banking">Banking</option>
            <option value="payments">Payments</option>
            <option value="insurance">Insurance</option>
            <option value="wealth_management">Wealth Management</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="funding-stage">Funding Stage</label>
          <select id="funding-stage" className="form-select" name="funding_stage" value={formData.funding_stage} onChange={handleChange}>
            <option value="Seed">Seed</option>
            <option value="Series A">Series A</option>
            <option value="Series B">Series B</option>
            <option value="Series C+">Series C+</option>
            <option value="Public">Public</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="days-since">Days Since Signature</label>
          <input id="days-since" className="form-input" type="number" name="days_since_signature" value={formData.days_since_signature} onChange={handleChange} min={0} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="jurisdiction">Jurisdiction</label>
          <select id="jurisdiction" className="form-select" name="jurisdiction" value={formData.jurisdiction} onChange={handleChange}>
            <option value="EU">EU</option>
            <option value="UK">UK</option>
            <option value="US">US</option>
            <option value="US-CA">US (California)</option>
            <option value="APAC">APAC</option>
          </select>
        </div>
        <div className="form-group form-group--full">
          <label className="form-label" htmlFor="regulatory-ctx">Regulatory Context</label>
          <input id="regulatory-ctx" className="form-input" type="text" name="regulatory_context" placeholder="PSD2, GDPR, SCA" value={formData.regulatory_context} onChange={handleChange} />
        </div>

        {/* Execution Mode */}
        <div className="form-group form-group--full" style={{ marginTop: '12px', padding: '16px', background: 'var(--bg-input)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
          <label className="form-label" style={{ marginBottom: '8px' }}>Outreach Execution Strategy</label>
          <div style={{ display: 'flex', gap: '20px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
              <input type="radio" name="execution_mode" checked={formData.execution_mode === 'auto'} onChange={() => handleRadio('auto')} />
              Fire Automatically (Immediate)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
              <input type="radio" name="execution_mode" checked={formData.execution_mode === 'schedule'} onChange={() => handleRadio('schedule')} />
              Schedule for Later
            </label>
          </div>
          
          {formData.execution_mode === 'schedule' && (
             <div style={{ marginTop: '16px' }}>
               <label className="form-label" htmlFor="scheduled_time">Select Initial Outreach Date & Time</label>
               <input id="scheduled_time" className="form-input" type="datetime-local" name="scheduled_time" value={formData.scheduled_time} onChange={handleChange} style={{ marginTop: '4px', maxWidth: '300px' }} />
             </div>
          )}
        </div>
      </div>
      <div style={{ marginTop: 'var(--space-5)', display: 'flex', gap: 'var(--space-3)' }}>
        <button id="activate-btn" type="submit" className="btn btn--primary btn--lg" disabled={loading || !formData.name}>
          {loading && <span className="btn__spinner" />}
          {loading ? 'Running Pipeline…' : 'Generate & Stage'}
        </button>
        <button type="button" className="btn btn--secondary btn--lg" onClick={() => {
          setFormData({
            name: 'Acme Bank', industry: 'fintech', funding_stage: 'Series A',
            days_since_signature: 14, primary_contact_name: 'Sarah Chen',
            jurisdiction: 'EU', regulatory_context: 'PSD2, GDPR', timezone: 'US/Eastern',
            execution_mode: 'auto', scheduled_time: ''
          });
          setError(null);
        }}>
          Fill Demo Data
        </button>
      </div>
    </form>
  );
}
