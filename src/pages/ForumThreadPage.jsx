import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { createForumReply, getForumBlockStatus, getForumThread } from '../services/api';
import { useAuth } from '../context/AuthContext';

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function ForumThreadPage() {
  const { threadId } = useParams();
  const { isAuthenticated, member } = useAuth();
  const [thread, setThread] = useState(null);
  const [replies, setReplies] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [forumBlocked, setForumBlocked] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadThread() {
    try {
      setError('');
      const [threadData, blockData] = await Promise.all([
        getForumThread(threadId),
        member?.email ? getForumBlockStatus(member.email) : Promise.resolve({ blocked: false }),
      ]);
      setThread(threadData.thread || null);
      setReplies(threadData.replies || []);
      setForumBlocked(Boolean(blockData.blocked));
    } catch (loadError) {
      setError(loadError.message || 'שגיאה בטעינת האשכול');
    }
  }

  useEffect(() => {
    loadThread();
  }, [threadId, member?.email]);

  async function submitReply(event) {
    event.preventDefault();
    if (!isAuthenticated || !member?.email || !replyText.trim()) return;
    try {
      setSaving(true);
      await createForumReply(threadId, { text: replyText.trim(), userEmail: member.email });
      setReplyText('');
      await loadThread();
    } catch (replyError) {
      setError(replyError.message || 'שגיאה בפרסום תגובה');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section style={{ background: 'var(--ink)', color: 'white', padding: '2.6rem 0' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <p className="eyebrow" style={{ color: 'rgba(255,255,255,0.72)', marginBottom: '0.45rem' }}>פורום קהילה</p>
            <h1 className="font-display" style={{ margin: 0, color: 'white', fontSize: 'clamp(1.6rem, 3.2vw, 2.2rem)' }}>{thread?.title || 'טעינת אשכול...'}</h1>
          </div>
          <Link to="/community" state={{ tab: 'forum' }} className="btn-ghost" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.45)', marginTop: 0 }}>חזרה לפורומים</Link>
        </div>
      </section>

      <section className="section-pad" style={{ paddingTop: '1.8rem' }}>
        <div className="container" style={{ maxWidth: '900px' }}>
          {error ? <div className="tile" style={{ color: 'var(--coral)', marginBottom: '1rem' }}>{error}</div> : null}

          {thread ? (
            <article className="forum-panel" style={{ marginBottom: '1rem' }}>
              <div className="forum-panel-header" style={{ marginBottom: '0.7rem' }}>
                <h3 className="font-display" style={{ margin: 0 }}>{thread.title}</h3>
                <span className="forum-panel-count">{replies.length} תגובות</span>
              </div>
              <div style={{ color: 'var(--ink-soft)', fontSize: '0.82rem', marginBottom: '0.4rem' }}>{thread.category} · {thread.authorName} · {formatDateTime(thread.createdAt)}</div>
              <p style={{ marginTop: 0 }}>{thread.text}</p>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {(thread.keywords || []).map((keyword) => <span key={keyword} className="forum-keyword-tag">{keyword}</span>)}
              </div>
            </article>
          ) : null}

          <div className="forum-panel" style={{ marginBottom: '1rem' }}>
            <h3 className="font-display" style={{ marginTop: 0, marginBottom: '0.9rem' }}>תגובות</h3>
            <div className="forum-reply-list" style={{ maxHeight: 'none' }}>
              {replies.length ? replies.map((reply) => (
                <div key={reply.id} className="forum-reply-item">
                  <div className="forum-reply-item-meta">{reply.authorName} · {formatDateTime(reply.createdAt)}</div>
                  <div>{reply.text}</div>
                </div>
              )) : <div style={{ color: 'var(--ink-soft)', fontSize: '0.9rem' }}>עדיין אין תגובות. היו הראשונים להגיב.</div>}
            </div>
          </div>

          {isAuthenticated && !forumBlocked ? (
            <form className="forum-panel" onSubmit={submitReply} style={{ display: 'grid', gap: '0.7rem' }}>
              <h3 className="font-display" style={{ margin: 0 }}>הוספת תגובה</h3>
              <textarea className="field" rows={4} value={replyText} onChange={(event) => setReplyText(event.target.value)} placeholder="כתבו תגובה מכבדת לקהילה..." />
              <button className="btn-teal" type="submit" disabled={saving || !replyText.trim()}>
                {saving ? 'שולח תגובה...' : 'פרסום תגובה'}
              </button>
            </form>
          ) : (
            <div className="forum-panel">
              {forumBlocked ? <div className="forum-notice warning">החשבון חסום כרגע מכתיבה בפורום.</div> : <div className="forum-notice muted">כדי להוסיף תגובה יש להתחבר.</div>}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
