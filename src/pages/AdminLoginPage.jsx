import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';

function AdminLoginPage() {
  const navigate = useNavigate();
  const { login } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await login(email.trim().toLowerCase(), password, totpCode.trim() || undefined);
      if (result.requiresTwoFactor) {
        setRequiresTwoFactor(true);
      } else {
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--ink)', padding: '2rem 0' }}>
      <div className="container" style={{ maxWidth: '420px' }}>
        <div className="card card-body">
          <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>פורטל ניהול</p>
          <h2 className="font-display" style={{ marginTop: 0, marginBottom: '1.25rem', fontSize: '1.3rem' }}>כניסת מנהלים</h2>
          {error ? (
            <div role="alert" style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(201,79,72,0.1)', color: 'var(--coral)', fontWeight: 600 }}>
              {error}
            </div>
          ) : null}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label className="label">אימייל מנהל</label>
              <input
                className="field"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={requiresTwoFactor}
              />
            </div>
            <div>
              <label className="label">סיסמה</label>
              <input
                className="field"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={requiresTwoFactor}
              />
            </div>
            {requiresTwoFactor ? (
              <div>
                <label className="label">קוד אימות דו-שלבי</label>
                <input
                  className="field"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  autoFocus
                  required
                />
              </div>
            ) : null}
            <button className="btn-teal" type="submit" disabled={submitting}>
              {submitting ? 'מתחבר/ת...' : requiresTwoFactor ? 'אישור קוד' : 'כניסה לפאנל הניהול'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

export default AdminLoginPage;
