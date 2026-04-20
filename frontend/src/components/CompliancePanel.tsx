interface CompliancePanelProps {
  result: Record<string, unknown>;
}

interface Violation {
  rule: string;
  severity: string;
  suggestion: string;
}

export default function CompliancePanel({ result }: CompliancePanelProps) {
  const isCompliant = result.is_compliant as boolean;
  const violations = (result.violations as Violation[]) || [];
  const remediation = result.remediation as string;

  return (
    <div className="section-card animate-in">
      <div className="section-card__header">
        <div>
          <div className="section-card__title">🛡️ Compliance Audit</div>
          <div className="section-card__subtitle">Regulatory validation results</div>
        </div>
        <span className={`badge badge--${isCompliant ? 'completed' : 'failed'}`}>
          {isCompliant ? '✓ Compliant' : '✗ Violations'}
        </span>
      </div>
      <div className="section-card__body">
        {isCompliant && (
          <div className="compliance-pass">
            ✓ Message passed all regulatory checks. Safe to send.
          </div>
        )}

        {violations.length > 0 && violations.map((v, i) => (
          <div key={i} className="violation">
            <div className="violation__rule">⚠ {v.rule}</div>
            <div className="violation__suggestion">{v.suggestion}</div>
          </div>
        ))}

        {remediation && (
          <div style={{ marginTop: '12px' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Remediation
            </div>
            <div className="activity-data" style={{ maxHeight: 'none' }}>
              {remediation}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
