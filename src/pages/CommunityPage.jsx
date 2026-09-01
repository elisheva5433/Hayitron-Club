import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  castVote as submitVote,
  checkoutCommunityPurchaseProduct,
  createForumThread,
  getCommunityAnnouncements,
  getCommunityContent,
  getCommunityPurchaseProducts,
  getForumBlockStatus,
  getForumCategories,
  getForumThreads,
  getVotes,
} from '../services/api';
import { useAuth } from '../context/AuthContext';

const TAB_KEYS = {
  PURCHASES: 'purchases',
  FORUM: 'forum',
  VOTING: 'voting',
  CONTENT: 'content',
};

const COMMUNITY_TABS = [
  { key: TAB_KEYS.PURCHASES, label: 'קבוצות רכישה' },
  { key: TAB_KEYS.FORUM, label: 'פורומים' },
  { key: TAB_KEYS.VOTING, label: 'הצבעה לחודש הבא' },
  { key: TAB_KEYS.CONTENT, label: 'תוכן קהילתי' },
];

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function buildCountdown(closesAt) {
  if (!closesAt) return 'ללא תאריך סגירה';
  const target = new Date(closesAt);
  if (Number.isNaN(target.getTime())) return 'ללא תאריך סגירה';
  const diff = target.getTime() - Date.now();
  if (diff <= 0) return 'נסגר';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  return `${days} ימים ${hours} שעות`;
}

export default function CommunityPage() {
  const { member, isAuthenticated } = useAuth();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(Object.values(TAB_KEYS).includes(location.state?.tab) ? location.state.tab : TAB_KEYS.PURCHASES);

  const [announcements, setAnnouncements] = useState([]);
  const [currentAnnouncementIndex, setCurrentAnnouncementIndex] = useState(0);

  const [products, setProducts] = useState([]);
  const [checkoutLoadingId, setCheckoutLoadingId] = useState(null);
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [checkoutMessageType, setCheckoutMessageType] = useState('error');
  const [checkoutProduct, setCheckoutProduct] = useState(null);
  const checkoutSectionRef = useRef(null);
  const checkoutMessageRef = useRef(null);
  const [scrollToCheckoutSection, setScrollToCheckoutSection] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({
    buyerName: '',
    buyerPhone: '',
    buyerEmail: '',
    holderName: '',
    cardNumber: '',
    expMonth: '',
    expYear: '',
    cvv: '',
  });

  const [categories, setCategories] = useState([]);
  const [threads, setThreads] = useState([]);
  const [threadQuery, setThreadQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [newThreadText, setNewThreadText] = useState('');
  const [newThreadKeywords, setNewThreadKeywords] = useState('');
  const [forumMessage, setForumMessage] = useState('');
  const [forumBlocked, setForumBlocked] = useState(false);
  const [showNewThreadForm, setShowNewThreadForm] = useState(false);

  const [votes, setVotes] = useState({});
  const [votedId, setVotedId] = useState(null);
  const [voteRound, setVoteRound] = useState(null);
  const [voteCandidates, setVoteCandidates] = useState([]);
  const [votingOpen, setVotingOpen] = useState(false);
  const [votingWindowOpen, setVotingWindowOpen] = useState(true);
  const [voteMessage, setVoteMessage] = useState('');

  const [contentItems, setContentItems] = useState([]);
  const [archiveItems, setArchiveItems] = useState([]);

  const totalVotes = useMemo(() => Object.values(votes).reduce((sum, value) => sum + Number(value || 0), 0), [votes]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      getCommunityAnnouncements(),
      getCommunityPurchaseProducts(),
      getForumCategories(),
      getForumThreads({}),
      getVotes(member?.email),
      getCommunityContent(),
      member?.email ? getForumBlockStatus(member.email) : Promise.resolve({ blocked: false }),
    ])
      .then(([annData, productsData, categoriesData, threadsData, votesData, contentData, blockData]) => {
        if (!mounted) return;
        setAnnouncements(annData.announcements || []);
        setProducts(productsData.products || []);
        setCategories(categoriesData.categories || []);
        setThreads(threadsData.threads || []);
        const nextVotes = {};
        (votesData.votes || []).forEach((item) => {
          nextVotes[item.optionId] = Number(item.count || 0);
        });
        setVotes(nextVotes);
        setVotedId(votesData.selectedOptionId || null);
        setVoteRound(votesData.round || null);
        setVoteCandidates((votesData.candidates || []).filter((candidate) => candidate.status !== 'canceled'));
        setVotingOpen(Boolean(votesData.votingOpen));
        setVotingWindowOpen(votesData.votingWindowOpen !== false);
        setContentItems(contentData.content || []);
        setArchiveItems(contentData.archive || []);
        setForumBlocked(Boolean(blockData.blocked));
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [member?.email]);

  useEffect(() => {
    if (announcements.length <= 1) return undefined;
    const timer = setInterval(() => {
      setCurrentAnnouncementIndex((current) => (current + 1) % announcements.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [announcements]);

  async function searchThreads() {
    try {
      const data = await getForumThreads({ query: threadQuery, categoryId: selectedCategoryId });
      setThreads(data.threads || []);
    } catch {
      setForumMessage('שגיאה בטעינת תוצאות החיפוש');
    }
  }

  async function submitNewThread(event) {
    event.preventDefault();
    if (!isAuthenticated) {
      setForumMessage('נדרשת התחברות כדי לפתוח אשכול חדש');
      return;
    }
    try {
      const defaultCategoryId = Number(selectedCategoryId || categories[0]?.id || 0);
      await createForumThread({
        title: newThreadTitle,
        text: newThreadText,
        categoryId: defaultCategoryId,
        keywords: newThreadKeywords.split(',').map((word) => word.trim()).filter(Boolean).slice(0, 3),
        userEmail: member.email,
      });
      setNewThreadTitle('');
      setNewThreadText('');
      setNewThreadKeywords('');
      setForumMessage('האשכול נשלח לאישור מנהל ויפורסם לאחר אישור.');
      setShowNewThreadForm(false);
      await searchThreads();
    } catch (error) {
      setForumMessage(error.message || 'שגיאה בפתיחת אשכול');
    }
  }

  async function castVote(optionId) {
    if (!isAuthenticated) return;
    try {
      setVoteMessage('');
      const data = await submitVote({ optionId, userEmail: member.email });
      const map = {};
      (data.votes || []).forEach((item) => {
        map[item.optionId] = Number(item.count || 0);
      });
      setVotes(map);
      setVotedId(data.selectedOptionId || null);
      setVoteRound(data.round || null);
      setVoteCandidates((data.candidates || []).filter((candidate) => candidate.status !== 'canceled'));
      setVotingOpen(Boolean(data.votingOpen));
      setVotingWindowOpen(data.votingWindowOpen !== false);
    } catch (error) {
      setVoteMessage(error.message || 'לא ניתן לשמור את ההצבעה');
    }
  }

  async function openCheckout(product) {
    if (!isAuthenticated || !member?.email) {
      setCheckoutMessage('יש להתחבר כדי לבצע רכישה');
      setScrollToCheckoutSection(true);
      return;
    }
    setCheckoutMessage('');
    setCheckoutProduct(product);
    setCheckoutForm({
      buyerName: member.name || '',
      buyerPhone: member.phone || '',
      buyerEmail: member.email || '',
      holderName: member.name || '',
      cardNumber: '',
      expMonth: '',
      expYear: '',
      cvv: '',
    });
    setScrollToCheckoutSection(true);
  }

  useEffect(() => {
    if (!scrollToCheckoutSection) return;
    checkoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setScrollToCheckoutSection(false);
  }, [scrollToCheckoutSection]);

  useEffect(() => {
    if (!checkoutMessage) return;
    checkoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    checkoutMessageRef.current?.focus({ preventScroll: true });
  }, [checkoutMessage]);

  function updateCheckoutForm(key, value) {
    setCheckoutForm((current) => ({ ...current, [key]: value }));
  }

  async function submitCheckout(event) {
    event.preventDefault();
    if (!checkoutProduct || !member?.email) {
      return;
    }

    setCheckoutMessage('');
    setCheckoutLoadingId(checkoutProduct.id);
    try {
      await checkoutCommunityPurchaseProduct(checkoutProduct.id, {
        userEmail: member.email,
        buyerName: checkoutForm.buyerName,
        buyerPhone: checkoutForm.buyerPhone,
        buyerEmail: checkoutForm.buyerEmail,
        card: {
          holderName: checkoutForm.holderName,
          cardNumber: checkoutForm.cardNumber,
          expMonth: checkoutForm.expMonth,
          expYear: checkoutForm.expYear,
          cvv: checkoutForm.cvv,
        },
      });
      setCheckoutMessageType('success');
      setCheckoutMessage('הרכישה בוצעה בהצלחה ונשלח אישור למייל.');
      setCheckoutProduct(null);
      const refreshed = await getCommunityPurchaseProducts();
      setProducts(refreshed.products || []);
    } catch (error) {
      setCheckoutMessageType('error');
      setCheckoutMessage(error.message || 'הרכישה נכשלה');
    } finally {
      setCheckoutLoadingId(null);
    }
  }

  const currentAnnouncement = announcements[currentAnnouncementIndex]?.bannerText || 'ברוכים הבאים לקהילת המועדון';
  const votingClosed = !votingOpen;

  function getTabButtonStyle(isActive) {
    return {
      borderRadius: '999px',
      border: isActive ? '1px solid transparent' : '1px solid rgba(255,255,255,0.4)',
      background: isActive ? 'var(--teal)' : 'rgba(255,255,255,0.08)',
      color: '#ffffff',
      fontWeight: 700,
      minHeight: '44px',
      padding: '0.62rem 1.05rem',
      transition: 'all .18s ease',
    };
  }

  return (
    <>
      <section style={{ background: 'var(--ink)', color: 'white', padding: '2.8rem 0 2rem' }}>
        <div className="container">
          <div className="community-announcement-banner">
            <span className="community-announcement-icon" aria-hidden="true">📢</span>
            <span>{currentAnnouncement}</span>
          </div>

          <h2 className="font-display" style={{ margin: 0, color: 'white', fontSize: 'clamp(1.8rem, 3.4vw, 2.4rem)' }}>קהילה</h2>
          <p style={{ margin: '0.45rem 0 1rem', color: 'rgba(255,255,255,0.75)' }}>קהילה פעילה, קבוצות רכישה, הצבעות ותוכן קהילתי.</p>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {COMMUNITY_TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  aria-pressed={isActive}
                  style={getTabButtonStyle(isActive)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-pad" style={{ paddingTop: '2rem' }}>
        <div className="container">
          {activeTab === TAB_KEYS.PURCHASES ? (
            <>
              <h3 className="font-display" style={{ marginTop: 0 }}>קבוצות רכישה פתוחות</h3>
              <p style={{ color: 'var(--ink-soft)' }}>גלריית מוצרים פעילים. הרכישה זמינה לחברים מזוהים בלבד.</p>
              <div ref={checkoutSectionRef} style={{ scrollMarginTop: '110px' }}>
                {checkoutMessage ? (
                  <div
                    ref={checkoutMessageRef}
                    className="tile"
                    role={checkoutMessageType === 'error' ? 'alert' : 'status'}
                    aria-live="assertive"
                    tabIndex={-1}
                    style={{ marginBottom: '1rem', color: checkoutMessageType === 'error' ? 'var(--coral)' : 'var(--teal)', fontWeight: 700 }}
                  >
                    {checkoutMessage}
                  </div>
                ) : null}
                {checkoutProduct ? (
                <div className="tile" style={{ marginBottom: '1rem' }}>
                  <h4 style={{ marginTop: 0, marginBottom: '0.6rem' }}>סיום רכישה: {checkoutProduct.name}</h4>
                  <div style={{ color: 'var(--ink-soft)', marginBottom: '0.85rem' }}>סכום לחיוב: ₪{Number(checkoutProduct.targetPrice || 0).toLocaleString('he-IL')}</div>
                  <form onSubmit={submitCheckout} style={{ display: 'grid', gap: '0.55rem' }}>
                    <input className="field" placeholder="שם רוכש" value={checkoutForm.buyerName} onChange={(event) => updateCheckoutForm('buyerName', event.target.value)} required />
                    <input className="field" placeholder="טלפון רוכש" value={checkoutForm.buyerPhone} onChange={(event) => updateCheckoutForm('buyerPhone', event.target.value)} required />
                    <input className="field" type="email" placeholder="אימייל רוכש" value={checkoutForm.buyerEmail} onChange={(event) => updateCheckoutForm('buyerEmail', event.target.value)} required />
                    <input className="field" placeholder="שם בעל הכרטיס" value={checkoutForm.holderName} onChange={(event) => updateCheckoutForm('holderName', event.target.value)} required />
                    <input className="field" placeholder="מספר כרטיס" value={checkoutForm.cardNumber} onChange={(event) => updateCheckoutForm('cardNumber', event.target.value)} inputMode="numeric" required />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.55rem' }}>
                      <input className="field" placeholder="MM" value={checkoutForm.expMonth} onChange={(event) => updateCheckoutForm('expMonth', event.target.value)} inputMode="numeric" required />
                      <input className="field" placeholder="YY או YYYY" value={checkoutForm.expYear} onChange={(event) => updateCheckoutForm('expYear', event.target.value)} inputMode="numeric" required />
                      <input className="field" placeholder="CVV" value={checkoutForm.cvv} onChange={(event) => updateCheckoutForm('cvv', event.target.value)} inputMode="numeric" required />
                    </div>
                    <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                      <button className="btn-primary" type="submit" disabled={checkoutLoadingId === checkoutProduct.id}>
                        {checkoutLoadingId === checkoutProduct.id ? 'מעבד סליקה...' : 'אישור רכישה ותשלום'}
                      </button>
                      <button className="btn-ghost" type="button" onClick={() => setCheckoutProduct(null)} disabled={checkoutLoadingId === checkoutProduct.id}>ביטול</button>
                    </div>
                  </form>
                </div>
              ) : null}
              </div>
              {products.length ? (
                <div className="grid-3">
                  {products.map((product) => (
                  <div key={product.id} className="tile" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <div style={{ height: '170px', borderRadius: '10px', background: 'var(--paper-2)', overflow: 'hidden', display: product.imageLink ? 'block' : 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {product.imageLink ? <img src={product.imageLink} alt={product.name} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} /> : <strong>{product.name}</strong>}
                    </div>
                    <strong>{product.name}</strong>
                    <div style={{ color: 'var(--teal)', fontWeight: 700 }}>₪{Number(product.targetPrice || 0).toLocaleString('he-IL')}</div>
                    <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>נסגר בעוד: {buildCountdown(product.closesAt)}</div>
                    <button className="btn-primary" type="button" disabled={checkoutLoadingId === product.id} onClick={() => openCheckout(product)} style={{ marginTop: 'auto' }}>
                      {checkoutLoadingId === product.id ? 'מעבד רכישה...' : 'להנות מהמוצר במחיר הכי זול'}
                    </button>
                  </div>
                  ))}
                </div>
              ) : (
                <div className="tile" style={{ color: 'var(--ink-soft)' }}>
                  כרגע אין קבוצות רכישה פעילות להצגה. צרו קבוצת רכישה פעילה בחלון הניהול.
                </div>
              )}
            </>
          ) : null}

          {activeTab === TAB_KEYS.FORUM ? (
            <>
              <div className="forum-layout">
                <div className="forum-panel">
                  <div className="forum-panel-header">
                    <h3 className="font-display">🧵 אשכולות קיימים</h3>
                    <span className="forum-panel-count">{threads.length} אשכולות</span>
                  </div>
                  <p style={{ color: 'var(--ink-soft)', fontSize: '0.85rem', marginTop: 0 }}>צפייה פתוחה לכולם. כתיבה ותגובה למשתמשים מזוהים בלבד.</p>

                  <div className="forum-search-row">
                    <input className="field" placeholder="חיפוש בקטגוריות ומילות מפתח" value={threadQuery} onChange={(event) => setThreadQuery(event.target.value)} />
                    <select value={selectedCategoryId} onChange={(event) => setSelectedCategoryId(event.target.value)}>
                      <option value="">כל הקטגוריות</option>
                      {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                    <button className="btn-ghost" type="button" onClick={searchThreads}>חפש</button>
                  </div>

                  <div className="forum-thread-list">
                    {threads.length ? threads.map((thread) => (
                      <Link
                        key={thread.id}
                        to={`/community/forum/${thread.id}`}
                        className="forum-thread-card"
                      >
                        <strong>{thread.title}</strong>
                        <div className="forum-thread-meta">{thread.category} · {thread.authorName} · {formatDateTime(thread.createdAt)}</div>
                        <div className="forum-thread-replies">{thread.replyCount} תגובות</div>
                      </Link>
                    )) : <div className="forum-empty-state">לא נמצאו אשכולות תואמים.</div>}
                  </div>
                </div>
              </div>

              <div className="forum-panel forum-new-thread-panel">
                <div className="forum-panel-header">
                  <h3 className="font-display">✍️ פתיחת אשכול חדש</h3>
                  <button
                    type="button"
                    className="forum-toggle-btn"
                    onClick={() => setShowNewThreadForm((current) => !current)}
                    disabled={!isAuthenticated || forumBlocked}
                  >
                    {showNewThreadForm ? 'סגירה' : '+ אשכול חדש'}
                  </button>
                </div>

                {showNewThreadForm ? (
                  <form onSubmit={submitNewThread} style={{ display: 'grid', gap: '0.65rem' }}>
                    <input className="field" placeholder="כותרת אשכול חדש" value={newThreadTitle} onChange={(event) => setNewThreadTitle(event.target.value)} disabled={!isAuthenticated || forumBlocked} />
                    <select value={selectedCategoryId} onChange={(event) => setSelectedCategoryId(event.target.value)} disabled={!isAuthenticated || forumBlocked}>
                      <option value="">בחירת קטגוריה</option>
                      {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                    <textarea className="field" rows={4} placeholder="תוכן האשכול" value={newThreadText} onChange={(event) => setNewThreadText(event.target.value)} disabled={!isAuthenticated || forumBlocked} />
                    <input className="field" placeholder="מילות מפתח (עד 3, מופרדות בפסיק)" value={newThreadKeywords} onChange={(event) => setNewThreadKeywords(event.target.value)} disabled={!isAuthenticated || forumBlocked} />
                    <button className="btn-primary" type="submit" disabled={!isAuthenticated || forumBlocked}>שליחת אשכול לאישור מנהל</button>
                  </form>
                ) : <p style={{ color: 'var(--ink-soft)', fontSize: '0.85rem', margin: 0 }}>לחצו על הכפתור כדי לפתוח טופס ולשתף נושא חדש עם הקהילה. האשכול יפורסם לאחר אישור מנהל.</p>}

                {forumMessage ? <div className="forum-notice success">{forumMessage}</div> : null}
              </div>
            </>
          ) : null}

          {activeTab === TAB_KEYS.VOTING ? (
            <>
              <h3 className="font-display" style={{ marginTop: 0 }}>הצבעה לקבוצת הרכישה הבאה</h3>
              {voteRound ? (
                <div style={{ color: 'var(--ink-soft)', marginBottom: '1rem' }}>
                  סבב: {voteRound.title} · סגירה: {formatDateTime(voteRound.endsAt)} · מצב: {votingClosed ? 'סגור' : 'פתוח'}
                </div>
              ) : null}
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {voteCandidates.map((candidate) => {
                  const count = votes[candidate.optionId] || 0;
                  const pct = totalVotes ? Math.round((count / totalVotes) * 100) : 0;
                  const selected = votedId === candidate.optionId;
                  return (
                    <button
                      key={candidate.optionId}
                      type="button"
                      onClick={() => castVote(candidate.optionId)}
                      disabled={!isAuthenticated || votingClosed}
                      style={{
                        border: `1px solid ${selected ? 'var(--teal)' : 'var(--line)'}`,
                        borderRadius: '12px',
                        background: 'white',
                        textAlign: 'right',
                        padding: '0.9rem 1rem',
                        position: 'relative',
                        overflow: 'hidden',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ position: 'absolute', inset: 0, left: `${100 - pct}%`, background: 'rgba(47,111,98,0.08)' }} />
                      <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong>{candidate.name}</strong>
                          <div style={{ color: 'var(--teal)', fontWeight: 700 }}>{candidate.currentPrice}</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div className="font-num" style={{ fontWeight: 700 }}>{pct}%</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{count} קולות</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {!isAuthenticated ? <p style={{ color: 'var(--ink-soft)' }}>רק משתמשים רשומים יכולים להצביע.</p> : null}
              {votingClosed ? <p style={{ color: 'var(--coral)' }}>{votingWindowOpen ? 'ההצבעה נסגרה ואי אפשר לשנות בחירה.' : 'חלון ההצבעה סגור כרגע על ידי מנהל המערכת.'}</p> : null}
              {votedId && !votingClosed ? <p style={{ color: 'var(--teal)' }}>ההצבעה נשמרה. אפשר לשנות בחירה כל עוד הסבב פתוח.</p> : null}
              {voteMessage ? <p style={{ color: 'var(--coral)' }}>{voteMessage}</p> : null}
            </>
          ) : null}

          {activeTab === TAB_KEYS.CONTENT ? (
            <>
              <h3 className="font-display" style={{ marginTop: 0 }}>תוכן קהילתי: מידע כלכלי וארכיון</h3>
              <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
                {contentItems.map((item) => (
                  <article key={item.id} className="tile" style={{ display: 'grid', gap: '0.5rem' }}>
                    {item.imageLink ? (
                      <div style={{ height: '160px', borderRadius: '10px', background: 'var(--paper-2)', overflow: 'hidden' }}>
                        <img src={item.imageLink} alt={item.title} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} />
                      </div>
                    ) : null}
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>{item.itemType}</div>
                    <strong>{item.title}</strong>
                    <p style={{ margin: 0 }}>{item.text}</p>
                  </article>
                ))}
              </div>

              <h4 className="font-display" style={{ marginBottom: '0.6rem' }}>ארכיון קבוצות רכישה קודמות</h4>
              <div className="grid-3">
                {archiveItems.map((item) => (
                  <div key={item.id} className="tile" style={{ display: 'grid', gap: '0.5rem' }}>
                    <strong>{item.name}</strong>
                    <div style={{ color: 'var(--teal)' }}>₪{Number(item.targetPrice || 0).toLocaleString('he-IL')}</div>
                    <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>{item.grouptitle}</div>
                    <div style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{formatDateTime(item.closesAt)}</div>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </section>
    </>
  );
}
