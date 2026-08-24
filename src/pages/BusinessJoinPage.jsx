import { useState } from 'react';
import { submitBusinessJoin } from '../services/api.js';

const INITIAL_FORM = {
  businessName: '',
  ownerName: '',
  businessId: '',
  businessAddress: '',
  businessPhone: '',
  businessEmail: '',
  businessWhatsapp: '',
  offerMessage: '',
  productDetails: '',
};

function BusinessJoinPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const payload = Object.fromEntries(
        Object.entries(form).map(([key, value]) => [key, String(value || '').trim()])
      );
      await submitBusinessJoin(payload);
      setSuccess('הטופס נשלח בהצלחה. נחזור אליכם בהקדם.');
      setForm(INITIAL_FORM);
    } catch (submitError) {
      setError(submitError.message || 'שגיאה בשליחת הטופס');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section style={{ background: 'var(--ink)', color: 'white', padding: '3.5rem 0' }}>
        <div className="container">
          <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>הצטרפות</p>
          <h2 className="font-display" style={{ margin: '0 0 0.5rem', fontSize: 'clamp(1.8rem, 3.5vw, 2.4rem)', color: 'white' }}>
            הצטרפות עסקים למועדון
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.72)', margin: 0 }}>
            עסק שמעוניין להיכנס להטבות המועדון מוזמן להשאיר פרטים ונחזור בהקדם.
          </p>
        </div>
      </section>

      <section id="business-join-flow" style={{ background: 'var(--paper-dim)', padding: '3.5rem 0' }}>
        <div className="container" style={{ maxWidth: '680px' }}>
          <div className="card card-body business-join-shell">
            <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1.2rem' }}>
              טופס הצטרפות עסק
            </h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="business-join-grid">
                <div><label className="label">שם העסק</label><input className="field" name="businessName" required value={form.businessName} onChange={handleChange} placeholder="לדוגמה: מאפיית ירושלים" /></div>
                <div><label className="label">שם בעל העסק</label><input className="field" name="ownerName" required value={form.ownerName} onChange={handleChange} placeholder="ישראל ישראלי" /></div>
                <div><label className="label">ח.פ העסק</label><input className="field" name="businessId" required value={form.businessId} onChange={handleChange} placeholder="000000000" /></div>
                <div><label className="label">כתובת העסק</label><input className="field" name="businessAddress" required value={form.businessAddress} onChange={handleChange} placeholder="רחוב, מספר, עיר" /></div>
                <div><label className="label">טלפון העסק</label><input className="field" name="businessPhone" type="tel" required value={form.businessPhone} onChange={handleChange} placeholder="03-0000000" /></div>
                <div><label className="label">מייל</label><input className="field" name="businessEmail" type="email" required value={form.businessEmail} onChange={handleChange} placeholder="business@example.com" /></div>
                <div><label className="label">וואצפ</label><input className="field" name="businessWhatsapp" required value={form.businessWhatsapp} onChange={handleChange} placeholder="050-0000000" /></div>
              </div>

              <div>
                <label className="label">מה תרצו להציע לנו ואנחנו נחזור אליכם</label>
                <textarea
                  className="field"
                  name="offerMessage"
                  required
                  value={form.offerMessage}
                  onChange={handleChange}
                  rows={4}
                  placeholder="ספרו לנו על סוג ההטבה שתרצו לתת לחברי המועדון"
                />
              </div>

              <div>
                <label className="label">פרטי המוצר של העסק</label>
                <textarea
                  className="field"
                  name="productDetails"
                  required
                  value={form.productDetails}
                  onChange={handleChange}
                  rows={4}
                  placeholder="פירוט המוצרים/השירותים הרלוונטיים למועדון"
                />
              </div>

              {error ? <p style={{ color: 'var(--coral)', margin: 0 }}>{error}</p> : null}
              {success ? <p style={{ color: 'var(--teal)', margin: 0, fontWeight: 700 }}>{success}</p> : null}

              <button className="btn-primary" type="submit" disabled={loading}>
                {loading ? 'שולח...' : 'שליחה'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}

export default BusinessJoinPage;
