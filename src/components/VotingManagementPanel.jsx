import { useEffect, useState } from 'react';
import {
  createAdminVotingCandidate,
  createAdminVotingRound,
  deleteAdminVotingCandidate,
  deleteAdminVotingRound,
  getAdminVotingRounds,
  updateAdminVotingCandidate,
  updateAdminVotingRound,
  updateVotingWindow,
} from '../services/api';
import AdminRecordsPanel from './AdminRecordsPanel';

const VOTING_STATUS_LABELS = {
  draft: 'טיוטה',
  active: 'פעיל',
  closed: 'סגור',
  canceled: 'מבוטל',
  archived: 'ארכיון',
  open: 'פעיל',
};

const VOTING_ROUND_TABS = [
  { id: 'work', label: 'פעילים וטיוטות', match: (round) => ['active', 'draft'].includes(round.status) },
  { id: 'active', label: 'פעילים', match: (round) => round.status === 'active' },
  { id: 'draft', label: 'טיוטות', match: (round) => round.status === 'draft' },
  { id: 'closed', label: 'סגורים', match: (round) => round.status === 'closed' },
  { id: 'canceled', label: 'מבוטלים', match: (round) => round.status === 'canceled' },
  { id: 'archived', label: 'ארכיון', match: (round) => round.status === 'archived' },
];

function getNextMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 2).padStart(2, '0')}`;
}

function getDefaultVotingEndDate(monthValue = getNextMonthValue()) {
  const [year, month] = String(monthValue || '').split('-').map(Number);
  const safeYear = Number.isInteger(year) ? year : new Date().getFullYear();
  const safeMonthIndex = Number.isInteger(month) ? month - 1 : new Date().getMonth();
  const endDate = new Date(safeYear, safeMonthIndex, 25);
  return endDate.toISOString().slice(0, 10);
}

function ConfirmDialog({ confirmation, onCancel, onConfirm, busy }) {
  if (!confirmation) return null;
  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div className="admin-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title">
        <h4 id="admin-confirm-title" className="font-display">{confirmation.title}</h4>
        <p>{confirmation.message}</p>
        <div>
          <button className="btn-ghost" type="button" onClick={onCancel} disabled={busy}>ביטול</button>
          <button className={confirmation.danger ? 'btn-primary danger' : 'btn-teal'} type="button" onClick={onConfirm} disabled={busy}>
            {busy ? 'מבצע...' : confirmation.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function VotingManagementPanel({ votingOpen = false, onUpdated }) {
  const [rounds, setRounds] = useState([]);
  const [activeTab, setActiveTab] = useState('work');
  const [search, setSearch] = useState('');
  const [localVotingOpen, setLocalVotingOpen] = useState(Boolean(votingOpen));
  const [newRoundForm, setNewRoundForm] = useState({ title: 'הצבעת מוצר לחודש הבא', targetMonth: getNextMonthValue(), endsAt: getDefaultVotingEndDate() });
  const [candidateForms, setCandidateForms] = useState({});
  const [editingCandidateId, setEditingCandidateId] = useState(null);
  const [editingCandidateForm, setEditingCandidateForm] = useState({ name: '', imageLink: '', imageBase64: '', currentPrice: '' });
  const [showCanceledCandidatesByRound, setShowCanceledCandidatesByRound] = useState({});
  const [panelError, setPanelError] = useState('');
  const [loadingRounds, setLoadingRounds] = useState(true);
  const [pendingAction, setPendingAction] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    setLocalVotingOpen(Boolean(votingOpen));
  }, [votingOpen]);

  useEffect(() => {
    let mounted = true;
    setLoadingRounds(true);
    getAdminVotingRounds({ status: activeTab, query: search })
      .then((data) => {
        if (!mounted) return;
        setRounds(data.rounds || []);
        setPanelError('');
      })
      .catch((error) => {
        if (mounted) setPanelError(error.message || 'שגיאה בטעינת סבבי ההצבעה');
      })
      .finally(() => {
        if (mounted) setLoadingRounds(false);
      });
    return () => {
      mounted = false;
    };
  }, [activeTab, search]);

  async function refreshRounds() {
    const data = await getAdminVotingRounds({ status: activeTab, query: search });
    setRounds(data.rounds || []);
    if (onUpdated) await onUpdated();
  }

  async function runAction(actionKey, action) {
    try {
      setPendingAction(actionKey);
      setPanelError('');
      await action();
    } catch (error) {
      setPanelError(error.message || 'הפעולה נכשלה');
    } finally {
      setPendingAction('');
    }
  }

  function askConfirmation(config) {
    setConfirmation(config);
  }

  async function confirmPendingAction() {
    if (!confirmation?.onConfirm) return;
    await runAction(confirmation.actionKey || 'confirm', async () => {
      await confirmation.onConfirm();
      setConfirmation(null);
    });
  }

  async function handleVotingToggle() {
    const nextVotingOpen = !localVotingOpen;
    await runAction('voting-window', async () => {
      await updateVotingWindow(nextVotingOpen);
      setLocalVotingOpen(nextVotingOpen);
      if (onUpdated) await onUpdated();
    });
  }

  async function handleCreateVotingRound(event) {
    event.preventDefault();
    if (!newRoundForm.title.trim() || !newRoundForm.endsAt) {
      setPanelError('יש להזין כותרת ותאריך סיום לסבב הצבעה');
      return;
    }
    await runAction('create-round', async () => {
      await createAdminVotingRound(newRoundForm);
      const nextMonth = getNextMonthValue();
      setNewRoundForm({ title: 'הצבעת מוצר לחודש הבא', targetMonth: nextMonth, endsAt: getDefaultVotingEndDate(nextMonth) });
      await refreshRounds();
    });
  }

  function handleVotingRoundStatus(round, status) {
    const labels = { active: 'פתיחת סבב', closed: 'סגירת הצבעה' };
    askConfirmation({
      title: labels[status] || 'עדכון סבב',
      message: status === 'active'
        ? `להפוך את "${round.title}" להצבעה שמוצגת בקהילה עכשיו?`
        : `לסגור את סבב ההצבעה "${round.title}" ולחשב זוכה?`,
      confirmText: status === 'active' ? 'פתח סבב' : 'סגור הצבעה',
      actionKey: `round-status-${round.id}`,
      onConfirm: async () => {
        await updateAdminVotingRound(round.id, { status });
        await refreshRounds();
      },
    });
  }

  function handleVotingRoundDelete(round) {
    const isDraft = round.status === 'draft';
    askConfirmation({
      title: isDraft ? 'מחיקת טיוטת סבב' : 'ביטול סבב הצבעה',
      message: isDraft ? `למחוק את סבב ההצבעה "${round.title}"?` : `להעביר את "${round.title}" למצב מבוטל?`,
      confirmText: isDraft ? 'מחק' : 'בטל סבב',
      danger: true,
      actionKey: `round-delete-${round.id}`,
      onConfirm: async () => {
        await deleteAdminVotingRound(round.id);
        await refreshRounds();
      },
    });
  }

  function getCandidateForm(roundId) {
    return candidateForms[roundId] || { name: '', imageLink: '', imageBase64: '', currentPrice: '' };
  }

  function updateCandidateForm(roundId, patch) {
    setCandidateForms((current) => ({ ...current, [roundId]: { ...getCandidateForm(roundId), ...patch } }));
  }

  function handleCandidateFileChange(roundId, event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateCandidateForm(roundId, { imageBase64: String(reader.result || '') });
    reader.readAsDataURL(file);
  }

  async function handleCandidateSubmit(event, roundId) {
    event.preventDefault();
    const form = getCandidateForm(roundId);
    if (!form.name.trim()) {
      setPanelError('יש להזין שם מוצר מועמד');
      return;
    }
    await runAction(`candidate-create-${roundId}`, async () => {
      await createAdminVotingCandidate(roundId, form);
      setCandidateForms((current) => ({ ...current, [roundId]: { name: '', imageLink: '', imageBase64: '', currentPrice: '' } }));
      await refreshRounds();
    });
  }

  function startCandidateEdit(candidate) {
    setEditingCandidateId(candidate.id);
    setEditingCandidateForm({ name: candidate.name || '', imageLink: candidate.imageLink || '', imageBase64: '', currentPrice: candidate.currentPrice || '' });
  }

  function handleEditingCandidateFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setEditingCandidateForm((current) => ({ ...current, imageBase64: String(reader.result || '') }));
    reader.readAsDataURL(file);
  }

  async function saveCandidateEdit(candidateId) {
    await runAction(`candidate-edit-${candidateId}`, async () => {
      await updateAdminVotingCandidate(candidateId, editingCandidateForm);
      setEditingCandidateId(null);
      await refreshRounds();
    });
  }

  function handleCandidateDelete(candidate) {
    askConfirmation({
      title: 'ביטול מועמד',
      message: `לבטל את המועמד "${candidate.name}"? בסבב פעיל הוא יסומן כמבוטל ולא יימחק פיזית.`,
      confirmText: 'בטל מועמד',
      danger: true,
      actionKey: `candidate-delete-${candidate.id}`,
      onConfirm: async () => {
        await deleteAdminVotingCandidate(candidate.id);
        await refreshRounds();
      },
    });
  }

  async function handleCandidateRestore(candidateId) {
    await runAction(`candidate-restore-${candidateId}`, async () => {
      await updateAdminVotingCandidate(candidateId, { status: 'active' });
      await refreshRounds();
    });
  }

  return (
    <div className="card card-body">
      <ConfirmDialog
        confirmation={confirmation}
        busy={Boolean(pendingAction)}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmPendingAction}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <h3 className="font-display" style={{ margin: 0, fontSize: '1.25rem' }}>ניהול הצבעה חודשית</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ fontSize: '0.85rem', color: localVotingOpen ? 'var(--teal)' : 'var(--coral)', fontWeight: 700 }}>
            חלון הצבעה: {localVotingOpen ? 'פתוח' : 'סגור'}
          </span>
          <button className={localVotingOpen ? 'btn-ghost' : 'btn-teal'} style={{ marginTop: 0 }} onClick={handleVotingToggle} type="button" disabled={pendingAction === 'voting-window'}>
            {pendingAction === 'voting-window' ? 'מעדכן...' : localVotingOpen ? 'סגור הצבעה' : 'פתח הצבעה'}
          </button>
        </div>
      </div>

      {panelError ? <div className="admin-panel-error" role="alert">{panelError}</div> : null}

      <form onSubmit={handleCreateVotingRound} style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr 0.8fr auto', gap: '0.65rem', marginBottom: '1.25rem', alignItems: 'start' }}>
        <input placeholder="כותרת סבב ההצבעה" value={newRoundForm.title} onChange={(event) => setNewRoundForm((current) => ({ ...current, title: event.target.value }))} disabled={pendingAction === 'create-round'} />
        <input type="month" value={newRoundForm.targetMonth} onChange={(event) => setNewRoundForm((current) => ({ ...current, targetMonth: event.target.value, endsAt: getDefaultVotingEndDate(event.target.value) }))} aria-label="חודש יעד" disabled={pendingAction === 'create-round'} />
        <input type="date" value={newRoundForm.endsAt} onChange={(event) => setNewRoundForm((current) => ({ ...current, endsAt: event.target.value }))} aria-label="תאריך סיום" disabled={pendingAction === 'create-round'} />
        <button className="btn-primary" type="submit" style={{ marginTop: 0 }} disabled={pendingAction === 'create-round'}>{pendingAction === 'create-round' ? 'יוצר...' : 'צור טיוטה'}</button>
      </form>

      {loadingRounds ? <div style={{ color: 'var(--ink-soft)', marginBottom: '0.8rem' }}>טוען סבבי הצבעה...</div> : null}

      <AdminRecordsPanel
        tabs={VOTING_ROUND_TABS}
        records={rounds}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="חיפוש לפי שם סבב או חודש"
        pageSize={10}
        getRecordId={(round) => round.id}
        getRecordSearchText={(round) => `${round.title || ''} ${round.targetMonth || ''} ${(round.candidates || []).map((candidate) => candidate.name).join(' ')}`}
        renderSummary={(round) => (
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <div style={{ fontWeight: 700 }}>{round.title}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                חודש יעד: {round.targetMonth || 'לא צוין'} · עד {String(round.endsAt || '').slice(0, 10)} · סטטוס: {VOTING_STATUS_LABELS[round.status] || round.status}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                {(round.candidates || []).filter((candidate) => candidate.status !== 'canceled').length} מועמדים פעילים · {(round.candidates || []).reduce((sum, candidate) => sum + Number(candidate.voteCount || 0), 0)} קולות
                {round.winningOptionId ? ` · זוכה: ${round.candidates.find((candidate) => candidate.optionId === round.winningOptionId)?.name || round.winningOptionId}` : ''}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {round.isCurrentVotingRound ? <span className="tag" style={{ background: 'rgba(47,111,98,0.12)', color: 'var(--teal)' }}>מוצג בקהילה עכשיו</span> : null}
              <span className="tag">לחצו לפתיחה</span>
            </div>
          </div>
        )}
        renderDetails={(round) => {
          const showCanceled = Boolean(showCanceledCandidatesByRound[round.id]);
          const candidatesToShow = showCanceled ? round.candidates : (round.candidates || []).filter((candidate) => candidate.status !== 'canceled');
          return (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>ניתן לשנות בחירה עד סגירת הסבב</div>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {round.status !== 'active' && round.status !== 'closed' && round.status !== 'canceled' ? (
                    <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" disabled={Boolean(pendingAction)} onClick={() => handleVotingRoundStatus(round, 'active')}>פתח סבב זה</button>
                  ) : round.status === 'active' ? (
                    <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" disabled={Boolean(pendingAction)} onClick={() => handleVotingRoundStatus(round, 'closed')}>סגור הצבעה</button>
                  ) : round.status === 'closed' && new Date(round.endsAt) > new Date() ? (
                    <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" disabled={Boolean(pendingAction)} onClick={() => handleVotingRoundStatus(round, 'active')}>פתח מחדש</button>
                  ) : null}
                  {round.status !== 'closed' ? (
                    <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--coral)' }} type="button" disabled={Boolean(pendingAction)} onClick={() => handleVotingRoundDelete(round)}>{round.status === 'draft' ? 'מחיקה' : 'ביטול'}</button>
                  ) : null}
                </div>
              </div>

              <div style={{ display: 'grid', gap: '0.6rem', marginBottom: '0.75rem' }}>
                {(round.candidates || []).some((candidate) => candidate.status === 'canceled') ? (
                  <button className="btn-ghost" style={{ justifySelf: 'start', marginTop: 0, fontSize: '0.78rem' }} type="button" onClick={() => setShowCanceledCandidatesByRound((current) => ({ ...current, [round.id]: !current[round.id] }))}>
                    {showCanceled ? 'הסתר מועמדים שבוטלו' : 'הצג מועמדים שבוטלו'}
                  </button>
                ) : null}
                {candidatesToShow.length ? candidatesToShow.map((candidate) => (
                  <div key={candidate.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                    {editingCandidateId === candidate.id ? (
                      <div style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
                        <input value={editingCandidateForm.name} onChange={(event) => setEditingCandidateForm((current) => ({ ...current, name: event.target.value }))} placeholder="שם מוצר" disabled={pendingAction === `candidate-edit-${candidate.id}`} />
                        <input value={editingCandidateForm.currentPrice} onChange={(event) => setEditingCandidateForm((current) => ({ ...current, currentPrice: event.target.value }))} placeholder="מחיר נוכחי, לדוגמה: ₪890 במקום ₪1,450" disabled={pendingAction === `candidate-edit-${candidate.id}`} />
                        <div>
                          <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונת מוצר</label>
                          <input type="file" accept="image/*" onChange={handleEditingCandidateFileChange} disabled={pendingAction === `candidate-edit-${candidate.id}`} />
                          {(editingCandidateForm.imageBase64 || editingCandidateForm.imageLink) ? (
                            <img src={editingCandidateForm.imageBase64 || editingCandidateForm.imageLink} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '70px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
                          ) : null}
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn-teal" style={{ marginTop: 0 }} type="button" disabled={pendingAction === `candidate-edit-${candidate.id}`} onClick={() => saveCandidateEdit(candidate.id)}>{pendingAction === `candidate-edit-${candidate.id}` ? 'שומר...' : 'שמור עריכה'}</button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} type="button" disabled={Boolean(pendingAction)} onClick={() => setEditingCandidateId(null)}>בטל</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                          {candidate.imageLink ? <img src={candidate.imageLink} alt={candidate.name} style={{ width: '46px', height: '46px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)', flexShrink: 0 }} /> : null}
                          <div>
                            <div style={{ fontWeight: 700 }}>{candidate.name}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{candidate.currentPrice || 'ללא מחיר'} · {candidate.voteCount} קולות{candidate.status === 'canceled' ? ' · בוטל' : ''}</div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          {round.status === 'draft' ? (
                            <button className="btn-primary" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" disabled={Boolean(pendingAction)} onClick={() => startCandidateEdit(candidate)}>עריכה</button>
                          ) : null}
                          {round.status === 'active' && candidate.status === 'canceled' ? (
                            <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" disabled={pendingAction === `candidate-restore-${candidate.id}`} onClick={() => handleCandidateRestore(candidate.id)}>{pendingAction === `candidate-restore-${candidate.id}` ? 'מחזיר...' : 'החזר לפעילות'}</button>
                          ) : null}
                          {round.status !== 'closed' && candidate.status !== 'canceled' ? (
                            <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--coral)' }} type="button" disabled={Boolean(pendingAction)} onClick={() => handleCandidateDelete(candidate)}>{round.status === 'draft' ? 'מחיקה' : 'ביטול מועמד'}</button>
                          ) : null}
                        </div>
                      </>
                    )}
                  </div>
                )) : <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>אין עדיין מועמדים בסבב זה.</div>}
              </div>

              {round.status === 'draft' ? <form onSubmit={(event) => handleCandidateSubmit(event, round.id)} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.5rem', alignItems: 'start' }}>
                <input placeholder="שם מוצר חדש" value={getCandidateForm(round.id).name} onChange={(event) => updateCandidateForm(round.id, { name: event.target.value })} disabled={pendingAction === `candidate-create-${round.id}`} />
                <input placeholder="מחיר נוכחי" value={getCandidateForm(round.id).currentPrice} onChange={(event) => updateCandidateForm(round.id, { currentPrice: event.target.value })} disabled={pendingAction === `candidate-create-${round.id}`} />
                <button className="btn-teal" type="submit" style={{ marginTop: 0 }} disabled={pendingAction === `candidate-create-${round.id}`}>{pendingAction === `candidate-create-${round.id}` ? 'מוסיף...' : 'הוסף מועמד'}</button>
                <input type="file" accept="image/*" onChange={(event) => handleCandidateFileChange(round.id, event)} style={{ gridColumn: '1 / -1' }} disabled={pendingAction === `candidate-create-${round.id}`} />
                {getCandidateForm(round.id).imageBase64 ? (
                  <img src={getCandidateForm(round.id).imageBase64} alt="תצוגה מקדימה" style={{ height: '60px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)', gridColumn: '1 / -1' }} />
                ) : null}
              </form> : <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>מועמדים ניתנים לעריכה רק לפני פתיחת הסבב.</div>}
            </div>
          );
        }}
        emptyText="אין סבבי הצבעה בתצוגה הזו."
      />
    </div>
  );
}
