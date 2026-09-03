import { Fragment } from 'react';

function AdminUsersTab({
  usersList,
  userQuery,
  setUserQuery,
  filteredUsers,
  exportToExcel,
  handleUserStatus,
  handleCredit,
  toggleBanHistory,
  banHistoryUserId,
  banHistoryLoading,
  banHistory,
}) {
  return (
    <>
      {/* Users Management */}
      <div style={{ marginBottom: '3rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 className="font-display" style={{ margin: 0, fontSize: '1.25rem' }}>ניהול משתמשים</h3>
          <button className="btn-primary" onClick={exportToExcel} type="button">📥 ייצוא Excel</button>
        </div>
        <input placeholder="חיפוש לפי שם, מייל או מספר כרטיס" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} />
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--line)' }}>
                <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>שם</th>
                <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>אימייל</th>
                <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>סטטוס</th>
                <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>יתרה</th>
                <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>פעולות</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map(u => (
                <Fragment key={u.id}>
                  <tr style={{ borderBottom: '1px solid var(--line)' }}>
                    <td style={{ padding: '0.75rem' }}>{u.name}</td>
                    <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--ink-soft)' }}>{u.email}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.25rem 0.6rem',
                        borderRadius: '999px',
                        background: u.status === 'active' ? 'rgba(47,111,98,0.12)' : 'rgba(193,72,61,0.12)',
                        color: u.status === 'active' ? 'var(--teal)' : 'var(--coral)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                      }}>
                        {u.status === 'active' ? '✓ פעיל' : '✗ חסום'}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem', fontWeight: 600 }}>₪{u.balance}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button className="btn-ghost" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', marginTop: 0 }} onClick={() => handleUserStatus(u.id, u.status === 'active' ? 'inactive' : 'active')} type="button">
                          {u.status === 'active' ? 'חסום' : 'הפעל'}
                        </button>
                        <button className="btn-primary" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', marginTop: 0 }} onClick={() => handleCredit(u.id)} type="button">זיכוי</button>
                        <button className="btn-ghost" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', marginTop: 0 }} onClick={() => toggleBanHistory(u.id)} type="button">
                          {banHistoryUserId === u.id ? 'סגור היסטוריה' : 'היסטוריית חסימות'}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {banHistoryUserId === u.id ? (
                    <tr style={{ borderBottom: '1px solid var(--line)' }}>
                      <td colSpan={5} style={{ padding: '0.75rem', background: 'var(--paper-2)' }}>
                        {banHistoryLoading ? (
                          <div style={{ color: 'var(--ink-soft)' }}>טוען היסטוריה...</div>
                        ) : banHistory.length ? (
                          <div style={{ display: 'grid', gap: '0.5rem' }}>
                            {banHistory.map((block) => (
                              <div key={block.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                                <div>
                                  <strong>{block.scope === 'account' ? 'חסימת חשבון מלאה' : 'חסימת פורום'}</strong>
                                  {' · '}{block.blockType === 'permanent' ? 'לצמיתות' : `עד ${String(block.endsAt || '').slice(0, 16).replace('T', ' ')}`}
                                  {block.reasonText ? <> · סיבה: {block.reasonText}</> : null}
                                </div>
                                <div style={{ color: 'var(--ink-soft)' }}>
                                  {block.cancelledAt ? `בוטלה ב-${String(block.cancelledAt).slice(0, 16).replace('T', ' ')}` : 'פעילה'}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div style={{ color: 'var(--ink-soft)' }}>אין היסטוריית חסימות למשתמש זה.</div>
                        )}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
          {usersList.total > 0 && (
            <p style={{ marginTop: '0.75rem', color: 'var(--ink-soft)', fontSize: '0.9rem' }}>
              מציג {filteredUsers.length} מתוך {usersList.total} משתמשים
              {usersList.items.length < usersList.total ? (
                <button className="btn-ghost" style={{ marginTop: 0, marginRight: '0.75rem' }} type="button" onClick={usersList.loadMore} disabled={usersList.loadingMore}>
                  {usersList.loadingMore ? 'טוען...' : 'טען עוד'}
                </button>
              ) : null}
            </p>
          )}
        </div>
      </div>
    </>
  );
}

export default AdminUsersTab;
