import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import AiChat from './AiChat';

function Layout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { isAdminAuthenticated, logout: logoutAdmin } = useAdminAuth();
  const showBack = pathname !== '/';

  function handleBack() {
    // Forum threads live under /community, but history back may skip past the forum tab to whatever tab was open before
    if (pathname.startsWith('/community/forum/')) {
      navigate('/community', { state: { tab: 'forum' } });
      return;
    }
    navigate(-1);
  }

  function handleAdminLogout() {
    logoutAdmin();
    navigate('/');
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <NavLink className="brand" to="/" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem', textDecoration: 'none' }}>
            <img src="/לוגו הלב היהודי-02.png" alt="הלב היהודי" style={{ height: '48px', objectFit: 'contain', filter: 'brightness(1.8) contrast(0.9)' }} />
            <span style={{ fontSize: '0.72rem', color: 'var(--gold-soft)', letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>עם אחד. לב אחד. אין סוף אפשרויות.</span>
          </NavLink>
          <nav className="top-nav">
            <NavLink className={({ isActive }) => isActive ? 'active' : ''} to="/">בית</NavLink>
            <NavLink className={({ isActive }) => isActive ? 'active' : ''} to="/cards">הכרטיסים</NavLink>
            <NavLink className={({ isActive }) => isActive ? 'active' : ''} to="/benefits">הטבות</NavLink>
            <NavLink className={({ isActive }) => isActive ? 'active' : ''} to="/business-join">הצטרפות לעסקים</NavLink>
            <NavLink className={({ isActive }) => isActive ? 'active' : ''} to="/community">קהילה</NavLink>
            {isAdminAuthenticated && <NavLink className={({ isActive }) => isActive ? 'active' : ''} to="/admin">ניהול</NavLink>}
            <NavLink className={({ isActive }) => isActive ? 'active' : ''} to="/personal">אזור אישי</NavLink>
          </nav>
          {/* Admin's own session indicator + logout — a status chip, not a nav tab, independent of the member session */}
          {isAdminAuthenticated && (
            <div className="admin-session-badge" title="מחובר/ת כמנהל/ת מערכת">
              <span>מנהל</span>
              <button type="button" onClick={handleAdminLogout} aria-label="התנתקות ממצב ניהול">✕</button>
            </div>
          )}
        </div>
      </header>

      <main>
        {showBack && (
          <div style={{ background: 'var(--paper)', borderBottom: '1px solid var(--line)', padding: '0.5rem 0' }}>
            <div className="container">
              <button onClick={handleBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-soft)', fontSize: '0.88rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem', padding: '0.2rem 0' }}>
                <span aria-hidden="true" style={{ fontSize: '1.35rem', lineHeight: 1 }}>→</span> חזרה
              </button>
            </div>
          </div>
        )}
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2.5rem', padding: '3.5rem 0' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
              <img src="/לוגו הלב היהודי-02.png" alt="הלב היהודי" style={{ height: '36px', objectFit: 'contain' }} />
            </div>
            <p style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.6)', lineHeight: 1.7 }}>פורטל הטבות, קהילה וקבוצות רכישה לחברי המועדון ולבתי עסק שותפים ברחבי הארץ.</p>
          </div>
          <div>
            <div className="eyebrow" style={{ color: 'var(--gold-soft)', marginBottom: '0.75rem' }}>ניווט</div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <li><NavLink to="/cards" style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)' }}>הכרטיסים שלנו</NavLink></li>
              <li><NavLink to="/benefits" style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)' }}>מועדון העסקים השותפים</NavLink></li>
              <li><NavLink to="/benefits" style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)' }}>פרופילי עסקים</NavLink></li>
              <li><NavLink to="/community" style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)' }}>קהילה וקבוצות רכישה</NavLink></li>
              <li><NavLink to="/personal" style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)' }}>אזור אישי</NavLink></li>
            </ul>
          </div>
          <div>
            <div className="eyebrow" style={{ color: 'var(--gold-soft)', marginBottom: '0.75rem' }}>מידע</div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <li><NavLink to="/business-join" style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)' }}>הצטרפות עסקים</NavLink></li>
              <li><NavLink to="/faq" style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)' }}>שאלות ותשובות</NavLink></li>
              <li><NavLink to="/contact" style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)' }}>צור קשר</NavLink></li>
            </ul>
          </div>
          <div>
            <div className="eyebrow" style={{ color: 'var(--gold-soft)', marginBottom: '0.75rem' }}>מוקד שירות</div>
            <p style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.9, margin: 0 }}>
              וואצאפ: 0507216745<br />
              contact.jewishheart@gmail.com<br />
              א׳–ה׳ 08:00–19:00
            </p>
          </div>
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', padding: '1.25rem 0' }}>
          <div className="container" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'rgba(255,255,255,0.45)' }}>
            <span>תקנון ותנאי שימוש · מדיניות פרטיות</span>
            <span>© 2026 הלב היהודי. כל הזכויות שמורות.</span>
          </div>
        </div>
      </footer>
      <AiChat />
    </div>
  );
}

export default Layout;

