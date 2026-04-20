import { useState, useEffect } from 'react';
import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:8000' });

export function DataViews({ activeTab }: { activeTab: string }) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activeTab === 'dashboard') return;
    const loadData = async () => {
      setLoading(true);
      try {
        if (activeTab === 'workflows') {
          const res = await api.get('/api/workflows');
          setData(res.data.workflows || []);
        } else if (activeTab === 'companies') {
          const res = await api.get('/api/companies');
          setData(res.data.companies || []);
        } else if (activeTab === 'outreach') {
          const res = await api.get('/api/outreach');
          setData(res.data.outreach_emails || []);
        }
      } catch (err) {
        console.error("Failed to load", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [activeTab]);

  if (activeTab === 'dashboard') return null;

  return (
    <div className="section-card animate-in">
      <div className="section-card__header">
        <div>
          <div className="section-card__title">
            {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Database
          </div>
          <div className="section-card__subtitle">Complete records synced directly from the orchestration CRM</div>
        </div>
      </div>
      <div className="section-card__body">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Loading records...</div>
        ) : data.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
            No {activeTab} generated yet. Return to Dashboard to activate a company.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-light)', textAlign: 'left', color: 'var(--text-muted)' }}>
                  {Object.keys(data[0] || {}).map(k => (
                    <th key={k} style={{ padding: '12px', fontWeight: 600 }}>{k.toUpperCase()}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-light)' }}>
                    {Object.values(item).map((v: any, i) => (
                      <td key={i} style={{ padding: '12px', color: 'var(--text-dark)' }}>
                        {typeof v === 'object' ? JSON.stringify(v).substring(0, 50) + '...' : String(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
