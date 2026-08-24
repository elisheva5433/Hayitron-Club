import { useState } from 'react';
import { submitContact } from '../services/api.js';

const INITIAL_FORM = { name: '', phone: '', email: '', message: '' };

function ContactPage() {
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
      await submitContact(Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])));
      setSuccess('הפנייה נשלחה בהצלחה. נחזור אליכם בהקדם.');
      setForm(INITIAL_FORM);
    } catch (submitError) {
      setError(submitError.message || 'שגיאה בשליחת הפנייה');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section style={{ background: 'var(--ink)', color: 'white', padding: '3.5rem 0' }}>
        <div className="container">
          <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>אנחנו כאן בשבילכם</p>
          <h1 className="font-display" style={{ margin: 0, fontSize: 'clamp(1.8rem, 3.5vw, 2.4rem)', color: 'white' }}>צור קשר</h1>
          <p style={{ color: 'rgba(255,255,255,0.72)', margin: '0.75rem 0 0' }}>נשמח לעזור ולענות על כל שאלה.</p>
        </div>
      </section>

      <section className="section-pad">
        <div className="container" style={{ maxWidth: '820px' }}>
          <div className="card card-body contact-form-shell">
            <h2 className="font-display" style={{ marginTop: 0 }}>שלחו לנו הודעה</h2>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="grid-2">
                <div><label className="label" htmlFor="contact-name">שם</label><input className="field" id="contact-name" name="name" required value={form.name} onChange={handleChange} /></div>
                <div><label className="label" htmlFor="contact-phone">טלפון</label><input className="field" id="contact-phone" name="phone" type="tel" required value={form.phone} onChange={handleChange} /></div>
                <div><label className="label" htmlFor="contact-email">מייל</label><input className="field" id="contact-email" name="email" type="email" required value={form.email} onChange={handleChange} /></div>
              </div>
              <div><label className="label" htmlFor="contact-message">הודעה</label><textarea className="field" id="contact-message" name="message" required rows={6} value={form.message} onChange={handleChange} /></div>
              {error ? <p style={{ color: 'var(--coral)', margin: 0 }}>{error}</p> : null}
              {success ? <p style={{ color: 'var(--teal)', margin: 0, fontWeight: 700 }}>{success}</p> : null}
              <button className="btn-primary" type="submit" disabled={loading}>{loading ? 'שולח...' : 'שליחת פנייה'}</button>
            </form>
          </div>
          <div className="grid-2" style={{ marginTop: '1rem' }}>
            <a className="contact-card" href="https://wa.me/972507216745" target="_blank" rel="noreferrer">
              <span className="eyebrow">WhatsApp</span>
              <strong>0507216745</strong>
              <span>פתיחת שיחה ב־WhatsApp</span>
            </a>
          </div>
        </div>
      </section>
    </>
  );
}

export default ContactPage;