interface OutreachPreviewProps {
  message: Record<string, unknown>;
}

export default function OutreachPreview({ message }: OutreachPreviewProps) {
  const subject = (message.subject_line as string) || 'No subject';
  const body = (message.body as string) || '';
  const cta = (message.cta_text as string) || '';

  return (
    <div className="section-card animate-in">
      <div className="section-card__header">
        <div>
          <div className="section-card__title">✉️ Outreach Preview</div>
          <div className="section-card__subtitle">AI-generated personalized message</div>
        </div>
      </div>
      <div className="section-card__body" style={{ padding: 0 }}>
        <div className="email-preview">
          <div className="email-preview__bar">
            <span className="email-preview__bar-label">Subject:</span>
            <span className="email-preview__subject">{subject}</span>
          </div>
          <div className="email-preview__body">{body}</div>
          {cta && (
            <div className="email-preview__footer">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Call to Action</span>
              <button className="btn btn--action">{cta}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
