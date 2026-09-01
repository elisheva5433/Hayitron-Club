import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAdminAuth } from '../context/AdminAuthContext';

function PersonalPage() {
  const { member, transactions, isAuthenticated, isInitializing, statusMessage, setStatusMessage, login, register, topup, logout, refreshMember } = useAuth();
  const { isAdminAuthenticated, logout: logoutAdmin } = useAdminAuth();
  const [formMode, setFormMode] = useState('login');
  const [amount, setAmount] = useState('');
  const [showTopup, setShowTopup] = useState(false);

  // Pick up balance changes made by an admin (e.g. manual credit) since login,
  // and again whenever the tab regains focus in case the admin credited while it was open
  useEffect(() => {
    if (!isAuthenticated) return;
    refreshMember();
    window.addEventListener('focus', refreshMember);
    return () => window.removeEventListener('focus', refreshMember);
  }, [isAuthenticated]);
  function showStatusMessage(message) {
    setStatusMessage(message);
  }

  async function handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    try {
      await login(form.cardNumber.value.trim());
    } catch (error) {
      showStatusMessage(error.message);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    const form = e.target;
    try {
      await register({
        name: form.name.value.trim(),
        email: form.email.value.trim(),
        password: form.password.value,
        cardNumber: form.cardNumber.value.trim(),
      });
    } catch (error) {
      setStatusMessage(error.message);
    }
  }

  async function handleTopup(e) {
    e.preventDefault();
    try {
      await topup(Number(amount || 0));
      setAmount('');
      setShowTopup(false);
    } catch (error) {
      setStatusMessage(error.message);
    }
  }

  return (
    <>
      <section style={{ background: 'var(--ink)', color: 'white', padding: '3.5rem 0' }}>
        <div className="container">
          <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>חשבון</p>
          <h2 className="font-display" style={{ margin: '0 0 0.5rem', fontSize: 'clamp(1.8rem, 3.5vw, 2.4rem)', color: 'white' }}>האזור האישי</h2>
          <p style={{ color: 'rgba(255,255,255,0.72)', margin: 0 }}>ניהול הכרטיס, היתרה והפעולות שלכם.</p>
        </div>
      </section>

      <section className="section-pad" style={{ paddingTop: '2.5rem' }}>
        <div className="container">
          {isInitializing ? (
            <div style={{ maxWidth: '440px', margin: '0 auto' }}>
              <div className="card card-body" style={{ textAlign: 'center' }}>בודקים את ההתחברות...</div>
            </div>
          ) : !isAuthenticated ? (
            <div style={{ maxWidth: '440px', margin: '0 auto' }}>
              <div className="card card-body">
                <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1.25rem', fontSize: '1.2rem' }}>התחברות לאזור האישי</h3>
                {statusMessage ? (
                  <div role="alert" style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(201,79,72,0.1)', color: 'var(--coral)', fontWeight: 600 }}>
                    {statusMessage}
                  </div>
                ) : null}
                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div><label className="label">מספר כרטיס</label><input className="field" name="cardNumber" inputMode="numeric" autoComplete="cc-number" placeholder="0000 0000 0000 0000" required /></div>
                  <button className="btn-teal" type="submit">כניסה לאזור האישי</button>
                </form>
              </div>
            </div>
          ) : (
            <div className="personal-grid">
              <div>
                {/* card visual */}
                <div className="membership-card vip" style={{ marginBottom: '1.25rem', maxWidth: '380px', minHeight: '200px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1.4rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontFamily: "'Frank Ruhl Libre', serif", fontWeight: 700, fontSize: '1.1rem' }}>הלב היהודי</span>
                    <div className="chip" />
                  </div>
                  <div>
                    <div style={{ fontFamily: "'Rubik', sans-serif", letterSpacing: '0.12em', fontSize: '0.95rem', opacity: 0.9, marginBottom: '0.4rem' }}>
                      {member?.cardNumber || '0000 0000 0000 0000'}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', opacity: 0.75 }}>{member?.name}</span>
                      <span className="pill-active" style={{ fontSize: '0.78rem' }}>פעיל</span>
                    </div>
                  </div>
                </div>

                <div className="card card-body" style={{ marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h4 style={{ margin: 0 }}>יתרה</h4>
                    <span className="font-num" style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--gold)' }}>₪{member?.balance}</span>
                  </div>
                  {!showTopup ? (
                    <button className="btn-primary" style={{ width: '100%' }} onClick={() => setShowTopup(true)} type="button">טעינת כרטיס</button>
                  ) : (
                    <form onSubmit={handleTopup} style={{ display: 'flex', gap: '0.6rem' }}>
                      <input className="field" type="number" min="1" placeholder="סכום" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ flex: 1 }} />
                      <button className="btn-primary" type="submit">אישור</button>
                      <button className="btn-ghost" type="button" onClick={() => setShowTopup(false)}>ביטול</button>
                    </form>
                  )}
                </div>

                <button className="btn-ghost" style={{ width: '100%' }} onClick={() => { logout(); if (isAdminAuthenticated) logoutAdmin(); }} type="button">התנתקות</button>
              </div>

              <div>
                <h3 className="font-display" style={{ marginBottom: '1rem', fontSize: '1.2rem' }}>פעולות אחרונות</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {transactions.map((transaction) => {
                    const amount = Number(transaction.amount || 0);
                    const date = new Date(`${transaction.createdAt}Z`).toLocaleDateString('he-IL');
                    return (
                    <div key={transaction.id} className="tile" style={{ padding: '0.85rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{transaction.businessName}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{date}</div>
                      </div>
                      <span className="font-num" style={{ fontWeight: 700, color: amount >= 0 ? 'var(--teal)' : 'var(--coral)' }}>
                        {amount >= 0 ? '+' : ''}₪{Math.abs(amount)}
                      </span>
                    </div>
                    );
                  })}
                  {transactions.length === 0 ? <p style={{ color: 'var(--ink-soft)' }}>עדיין אין פעולות להצגה.</p> : null}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export default PersonalPage;

