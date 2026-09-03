function AdminAuditTab({ auditLogs, auditLogsCursor, loadMoreAuditLogs, auditLogsLoadingMore }) {
  return (
    <>
      <div style={{ marginTop: '3rem' }}>
        <h3 className="font-display" style={{ marginBottom: '1rem', fontSize: '1.25rem' }}>יומן פעולות מנהל (Audit)</h3>
        <div className="card card-body" style={{ maxHeight: '420px', overflowY: 'auto' }}>
          <div style={{ display: 'grid', gap: '0.7rem' }}>
            {auditLogs.length ? auditLogs.map((log) => (
              <div key={log.id} className="tile" style={{ padding: '0.8rem 0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.9rem' }}>{log.action}</strong>
                  <span style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{log.createdAt}</span>
                </div>
                <div style={{ marginTop: '0.3rem', color: 'var(--ink-soft)', fontSize: '0.85rem' }}>
                  {log.actorEmail} · {log.entityType} #{log.entityId || '-'}
                </div>
                {log.details ? (
                  <pre style={{ margin: '0.5rem 0 0', background: 'var(--paper-2)', padding: '0.5rem', borderRadius: '8px', fontSize: '0.75rem', overflowX: 'auto' }}>{JSON.stringify(log.details, null, 2)}</pre>
                ) : null}
              </div>
            )) : <div style={{ color: 'var(--ink-soft)' }}>עדיין לא נרשמו פעולות ניהול.</div>}
          </div>
        </div>
        {auditLogsCursor ? (
          <button className="btn-ghost" style={{ marginTop: '0.75rem' }} type="button" onClick={loadMoreAuditLogs} disabled={auditLogsLoadingMore}>
            {auditLogsLoadingMore ? 'טוען...' : 'טען עוד'}
          </button>
        ) : null}
      </div>
    </>
  );
}

export default AdminAuditTab;
