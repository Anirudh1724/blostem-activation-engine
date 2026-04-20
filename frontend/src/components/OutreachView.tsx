import { useState, useEffect } from 'react';
import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:8000' });

export function OutreachView() {
  const [emails, setEmails] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEmail, setSelectedEmail] = useState<any | null>(null);
  const [editedBody, setEditedBody] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/outreach');
        const data = res.data.outreach_emails || [];
        setEmails(data);
        if (data.length > 0) {
          setSelectedEmail(data[0]);
          setEditedBody(data[0].body || '');
        }
      } catch (err) {
        console.error("Failed to load outreach", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const handleSelect = (email: any) => {
    setSelectedEmail(email);
    setEditedBody(email.body || '');
  };

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      // Mock saving update
      setEmails(prev => prev.map(e => e.workflow_id === selectedEmail.workflow_id ? { ...e, body: editedBody } : e));
      setSaving(false);
    }, 800);
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Loading outreach queue...</div>;
  }

  if (emails.length === 0) {
    return (
      <div className="section-card animate-in">
        <div className="empty">
          <div className="empty__icon">📭</div>
          <div className="empty__title">Outreach Queue is Empty</div>
          <div className="empty__desc">Activate a company to generate an outbound email.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="section-card animate-in" style={{ display: 'flex', minHeight: '600px' }}>
      {/* Inbox List (Left) */}
      <div style={{ width: '320px', borderRight: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '16px', borderBottom: '1px solid var(--border-light)', fontWeight: 600 }}>Outreach Queue</div>
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {emails.map((email, idx) => {
            const isActive = selectedEmail?.workflow_id === email.workflow_id;
            return (
              <div 
                key={idx}
                onClick={() => handleSelect(email)}
                style={{ 
                  padding: '16px', 
                  borderBottom: '1px solid var(--border-light)',
                  cursor: 'pointer',
                  background: isActive ? 'var(--blue-light)' : 'transparent',
                  borderLeft: isActive ? '4px solid var(--blue)' : '4px solid transparent'
                }}
              >
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: isActive ? 'var(--blue)' : 'var(--text-dark)' }}>
                  {email.company_id || 'Unknown Company'}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-body)', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {email.subject}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Email Editor / Preview (Right) */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--bg-card)' }}>
        {selectedEmail ? (
          <>
            <div style={{ padding: '24px', borderBottom: '1px solid var(--border-light)' }}>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '8px' }}>
                {selectedEmail.subject}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Target: <strong>{selectedEmail.company_id}</strong> · Generated: {new Date(selectedEmail.generated_at).toLocaleString()}
              </div>
            </div>
            <div style={{ flex: 1, padding: '24px', display: 'flex', flexDirection: 'column' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-body)', marginBottom: '8px' }}>
                Email Template Body (Editable)
              </label>
              <textarea 
                value={editedBody}
                onChange={(e) => setEditedBody(e.target.value)}
                style={{
                  flex: 1,
                  padding: '16px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)',
                  fontFamily: 'inherit',
                  fontSize: '0.95rem',
                  lineHeight: '1.6',
                  color: 'var(--text-dark)',
                  resize: 'none',
                  outline: 'none',
                  boxShadow: 'var(--shadow-sm)'
                }}
              />
            </div>
            <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-light)', background: 'var(--bg-input)', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="btn btn--secondary">Cancel Edit</button>
              <button className="btn btn--primary" onClick={handleSave} disabled={saving || editedBody === selectedEmail.body}>
                {saving ? 'Saving...' : 'Save Template Changes'}
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
            Select an email to view and edit
          </div>
        )}
      </div>
    </div>
  );
}
