import { Fragment } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function AdminGroupsTab({
  groupForm,
  setGroupForm,
  handleGroupSubmit,
  handleGroupImageFileChange,
  GROUP_TABS,
  groupTab,
  handleGroupTabChange,
  filteredGroups,
  editingGroupId,
  editingGroupForm,
  setEditingGroupForm,
  handleEditingGroupFileChange,
  saveGroupEdit,
  setEditingGroupId,
  startGroupEdit,
  handleGroupStatus,
  viewingOrdersGroupId,
  handleToggleGroupOrders,
  handleGroupDelete,
  groupOrdersLoading,
  groupOrders,
  exportGroupOrdersToExcel,
  groupsList,
  groupStatusLabels,
}) {
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ניהול קבוצות רכישה</h3>
          <form onSubmit={handleGroupSubmit} style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <input placeholder="שם קבוצת רכישה" value={groupForm.title} onChange={(event) => setGroupForm((current) => ({ ...current, title: event.target.value }))} />
            <textarea placeholder="תיאור המוצר" value={groupForm.description} onChange={(event) => setGroupForm((current) => ({ ...current, description: event.target.value }))} style={{ minHeight: '70px', resize: 'vertical' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
              <select value={groupForm.category} onChange={(event) => setGroupForm((current) => ({ ...current, category: event.target.value }))}>
                <option>בית וגינה</option>
                <option>חינוך</option>
                <option>אוכל ומסעדנות</option>
                <option>פנאי ותיירות</option>
              </select>
              <select value={groupForm.region} onChange={(event) => setGroupForm((current) => ({ ...current, region: event.target.value }))}>
                <option>כל הארץ</option>
                <option>גוש דן</option>
                <option>ירושלים והסביבה</option>
                <option>חיפה והצפון</option>
              </select>
              <input type="number" placeholder="מחיר יעד" value={groupForm.targetPrice} onChange={(event) => setGroupForm((current) => ({ ...current, targetPrice: event.target.value }))} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
              <input placeholder="ספק" value={groupForm.supplier} onChange={(event) => setGroupForm((current) => ({ ...current, supplier: event.target.value }))} />
              <input type="date" value={groupForm.closesAt} onChange={(event) => setGroupForm((current) => ({ ...current, closesAt: event.target.value }))} />
              <input type="number" placeholder="יעד רוכשים / מלאי" value={groupForm.inventory} onChange={(event) => setGroupForm((current) => ({ ...current, inventory: event.target.value }))} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונת מוצר</label>
              <input type="file" accept="image/*" onChange={handleGroupImageFileChange} />
              {groupForm.imageBase64 ? (
                <img src={groupForm.imageBase64} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '90px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
              ) : null}
            </div>
            <button className="btn-primary" type="submit">צור קבוצה (טיוטה)</button>
          </form>

          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            {GROUP_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleGroupTabChange(tab.id)}
                className={groupTab === tab.id ? 'btn-teal' : 'btn-ghost'}
                style={{ marginTop: 0 }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--line)' }}>
                  <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>קבוצה</th>
                  <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>פתיחה / סגירה</th>
                  <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>נרשמים / יעד</th>
                  <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>סטטוס</th>
                  <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>פעולות</th>
                </tr>
              </thead>
              <tbody>
                {filteredGroups.length ? filteredGroups.map((group) => (
                  <Fragment key={group.id}>
                    {editingGroupId === group.id ? (
                      <tr key={`${group.id}-edit`} style={{ borderBottom: '1px solid var(--line)' }}>
                        <td colSpan={5} style={{ padding: '0.75rem' }}>
                          <div style={{ display: 'grid', gap: '0.6rem' }}>
                            <input placeholder="שם קבוצת רכישה" value={editingGroupForm.title} onChange={(event) => setEditingGroupForm((current) => ({ ...current, title: event.target.value }))} />
                            <textarea placeholder="תיאור המוצר" value={editingGroupForm.description} onChange={(event) => setEditingGroupForm((current) => ({ ...current, description: event.target.value }))} style={{ minHeight: '60px', resize: 'vertical' }} />
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.6rem' }}>
                              <input placeholder="קטגוריה" value={editingGroupForm.category} onChange={(event) => setEditingGroupForm((current) => ({ ...current, category: event.target.value }))} />
                              <input placeholder="אזור" value={editingGroupForm.region} onChange={(event) => setEditingGroupForm((current) => ({ ...current, region: event.target.value }))} />
                              <input type="number" placeholder="מחיר יעד" value={editingGroupForm.targetPrice} onChange={(event) => setEditingGroupForm((current) => ({ ...current, targetPrice: event.target.value }))} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.6rem' }}>
                              <input placeholder="ספק" value={editingGroupForm.supplier} onChange={(event) => setEditingGroupForm((current) => ({ ...current, supplier: event.target.value }))} />
                              <input type="date" value={editingGroupForm.closesAt} onChange={(event) => setEditingGroupForm((current) => ({ ...current, closesAt: event.target.value }))} />
                              <input type="number" placeholder="יעד רוכשים / מלאי" value={editingGroupForm.inventory} onChange={(event) => setEditingGroupForm((current) => ({ ...current, inventory: event.target.value }))} />
                            </div>
                            <div>
                              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונת מוצר</label>
                              <input type="file" accept="image/*" onChange={handleEditingGroupFileChange} />
                              {(editingGroupForm.imageBase64 || editingGroupForm.imageUrl) ? (
                                <img src={editingGroupForm.imageBase64 || editingGroupForm.imageUrl} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '80px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
                              ) : null}
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveGroupEdit(group.id)}>שמור עריכה</button>
                              <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingGroupId(null)}>בטל</button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      <tr key={group.id} style={{ borderBottom: '1px solid var(--line)' }}>
                        <td style={{ padding: '0.6rem' }}>
                          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                            {group.imageUrl ? (
                              <img src={group.imageUrl} alt={group.title} style={{ width: '46px', height: '46px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
                            ) : null}
                            <div>
                              <div style={{ fontWeight: 700 }}>{group.title}</div>
                              <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{group.category} · {group.region}</div>
                              <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>₪{group.targetPrice} · {group.supplier || 'ללא ספק'}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '0.6rem', fontSize: '0.85rem', color: 'var(--ink-soft)' }}>
                          <div>פתיחה: {group.openDate ? String(group.openDate).slice(0, 10) : 'לא הוגדר'}</div>
                          <div>סגירה: {group.closesAt ? String(group.closesAt).slice(0, 10) : 'לא הוגדר'}</div>
                        </td>
                        <td style={{ padding: '0.6rem' }}>
                          {group.quantitySold ?? group.participants ?? 0} מתוך {group.quantityMax || group.inventory || '∞'}
                        </td>
                        <td style={{ padding: '0.6rem' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '0.25rem 0.6rem',
                            borderRadius: '999px',
                            background: group.status === 'active' ? 'rgba(47,111,98,0.12)' : group.status === 'archived' ? 'rgba(120,120,120,0.15)' : 'rgba(193,72,61,0.12)',
                            color: group.status === 'active' ? 'var(--teal)' : group.status === 'archived' ? 'var(--ink-soft)' : 'var(--coral)',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                          }}>
                            {groupStatusLabels[group.status] || group.status}
                          </span>
                        </td>
                        <td style={{ padding: '0.6rem' }}>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} type="button" onClick={() => startGroupEdit(group)}>עריכה</button>
                            {group.status !== 'active' && group.status !== 'archived' ? (
                              <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} type="button" onClick={() => handleGroupStatus(group.id, 'active')}>
                                {group.status === 'closed' || group.status === 'sold_out' ? 'פתיחה מחדש' : 'פתיחה'}
                              </button>
                            ) : null}
                            {group.status === 'active' ? (
                              <button className="btn-primary" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} type="button" onClick={() => handleGroupStatus(group.id, 'closed')}>סגירה ידנית</button>
                            ) : null}
                            <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} type="button" onClick={() => handleToggleGroupOrders(group.id)}>
                              {viewingOrdersGroupId === group.id ? 'סגור נרשמים' : 'נרשמים / הזמנות'}
                            </button>
                            {group.status !== 'archived' ? (
                              <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem', color: 'var(--coral)' }} type="button" onClick={() => handleGroupDelete(group)}>מחיקה / ארכוב</button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    )}
                    {viewingOrdersGroupId === group.id ? (
                      <tr key={`${group.id}-orders`} style={{ borderBottom: '1px solid var(--line)' }}>
                        <td colSpan={5} style={{ padding: '0.75rem', background: 'var(--paper-2)' }}>
                          {groupOrdersLoading ? (
                            <div style={{ color: 'var(--ink-soft)' }}>טוען נרשמים...</div>
                          ) : groupOrders.length ? (
                            <div style={{ display: 'grid', gap: '0.6rem' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <strong>{groupOrders.length} נרשמים</strong>
                                <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => exportGroupOrdersToExcel(group)}>📥 ייצוא Excel</button>
                              </div>
                              <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                                  <thead>
                                    <tr style={{ borderBottom: '1px solid var(--line)' }}>
                                      <th style={{ textAlign: 'right', padding: '0.4rem' }}>שם רוכש</th>
                                      <th style={{ textAlign: 'right', padding: '0.4rem' }}>טלפון</th>
                                      <th style={{ textAlign: 'right', padding: '0.4rem' }}>אימייל</th>
                                      <th style={{ textAlign: 'right', padding: '0.4rem' }}>סטטוס תשלום</th>
                                      <th style={{ textAlign: 'right', padding: '0.4rem' }}>סכום</th>
                                      <th style={{ textAlign: 'right', padding: '0.4rem' }}>תאריך</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {groupOrders.map((order) => (
                                      <tr key={order.id} style={{ borderBottom: '1px solid var(--line)' }}>
                                        <td style={{ padding: '0.4rem' }}>{order.buyerName || order.buyername || '-'}</td>
                                        <td style={{ padding: '0.4rem' }}>{order.buyerPhone || order.buyerphone || '-'}</td>
                                        <td style={{ padding: '0.4rem' }}>{order.buyerEmail || order.buyeremail || '-'}</td>
                                        <td style={{ padding: '0.4rem' }}>{order.paymentStatus || order.paymentstatus || '-'}</td>
                                        <td style={{ padding: '0.4rem' }}>₪{order.amount}</td>
                                        <td style={{ padding: '0.4rem' }}>{String(order.createdAt || order.createdat || '').slice(0, 16).replace('T', ' ')}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          ) : (
                            <div style={{ color: 'var(--ink-soft)' }}>עדיין אין נרשמים לקבוצה זו.</div>
                          )}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )) : (
                  <tr>
                    <td colSpan={5} style={{ padding: '1rem', color: 'var(--ink-soft)' }}>אין קבוצות רכישה בתצוגה זו.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {groupsList.offset < groupsList.total ? (
            <div style={{ marginTop: '1rem', textAlign: 'center' }}>
              <button className="btn-ghost" type="button" onClick={groupsList.loadMore} disabled={groupsList.loadingMore}>
                {groupsList.loadingMore ? 'טוען קבוצות...' : `טען עוד קבוצות (${groupsList.offset} מתוך ${groupsList.total})`}
              </button>
            </div>
          ) : null}
        </div>

        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ביצועי קבוצות רכישה</h3>
          <div style={{ width: '100%', height: '320px' }}>
            <ResponsiveContainer>
              <BarChart data={groupsList.items} layout="vertical" margin={{ top: 8, right: 16, left: 16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="title" width={130} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="participants" radius={[0, 8, 8, 0]} fill="#2f6f62" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  );
}

export default AdminGroupsTab;
