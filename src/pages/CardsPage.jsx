import { useEffect, useRef, useState } from 'react';
import { createCardOrder, getCardBenefits } from '../services/api.js';
import { useLocation, useNavigate } from 'react-router-dom';

const cardTypes = [
  {
    id: 'basic', title: 'כרטיס בסיסי', cardName: 'ברכת הבית', tone: 'basic', price: '₪19', period: 'לחודש',
    benefitCardId: 'basic',
    perks: ['הטבות בסיסיות במאות עסקים', 'אינדקס הטבות מלא', 'אזור אישי דיגיטלי', 'גישה לפורום הקהילה'],
  },
  {
    id: 'vip', title: 'כרטיס פרימיום', cardName: 'בית נאמן', tone: 'vip', price: '₪49', period: 'לחודש',
    benefitCardId: 'beit-naaman-men',
    perks: ['כל הטבות הכרטיס הבסיסי', 'הנחות עומק בשותפים מובילים', 'הגרלות ואירועי VIP', 'עדיפות בקבוצות רכישה'],
  },
  {
    id: 'family', title: 'כרטיס תושבי חו"ל', cardName: 'בן בית', tone: 'benbait', price: '₪89', period: 'לחודש',
    benefitCardId: 'ben-bait',
    tagline: 'בישראל אתה בן בית - לתושבי חו"ל מגיע יותר.',
    description: 'כרטיס בן בית מעניק לתושבי חוץ הנחות ייחודיות במאות עסקים ברחבי הארץ - כי כשאתה מגיע הביתה, מגיע לך לקבל יותר.',
    perks: ['הטבות ייחודיות לתושבי חו"ל', 'דיסקונטים במאות עסקים', 'תמיכה עדיפה'],
  },
];

const pickupPoints = [
  'ירושלים — רחוב המלך ג׳ורג׳ 12',
  'בני ברק — רבי עקיבא 45',
  'בית שמש — שדרות נהר הירדן 8',
  'מודיעין עילית — אבני נזר 16',
];

const emptyOrderForm = {
  purchaserName: '',
  purchaserPhone: '',
  purchaserEmail: '',
  holderName: '',
  holderIdNumber: '',
  holderAddress: '',
  holderPhone: '',
  holderEmail: '',
  holderCardName: '',
  deliveryMethod: 'pickup',
  pickupPoint: '',
};

function CardVisual({ tone, cardName }) {
  const lastDigits = { basic: '7790', vip: '4457', family: '2201', benbait: '3614' }[tone];
  return (
    <div style={{ perspective: '1200px', marginBottom: '1.5rem' }}>
      <div
        className={`membership-card ${tone === 'benbait' ? '' : tone}`}
        style={{
          minHeight: '200px', position: 'relative', display: 'flex', flexDirection: 'column',
          justifyContent: 'space-between', padding: '1.3rem',
          ...(tone === 'benbait' ? { background: 'linear-gradient(135deg, #124d40 0%, #25755f 52%, #0d3028 100%)' } : {}),
          transform: 'rotateY(-10deg) rotateX(5deg)',
          transition: 'transform .25s ease',
          boxShadow: '0 20px 50px -15px rgba(0,0,0,0.45)',
          borderRadius: '18px',
        }}
        onMouseEnter={e => e.currentTarget.style.transform = 'rotateY(-3deg) rotateX(2deg) scale(1.02)'}
        onMouseLeave={e => e.currentTarget.style.transform = 'rotateY(-10deg) rotateX(5deg)'}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <span style={{ fontFamily: "'Frank Ruhl Libre', serif", fontWeight: 700, fontSize: '1.1rem', letterSpacing: '0.04em' }}>
            <img src="/לוגו הלב היהודי-02.png" alt="הלב היהודי" style={{ height: '28px', objectFit: 'contain', mixBlendMode: 'screen', filter: 'brightness(2)' }} />
          </span>
          <div className="chip" />
        </div>
        <div>
          {cardName && (
            <div style={{ marginBottom: '0.4rem' }}>
              <div style={{ fontFamily: "'Frank Ruhl Libre', serif", fontSize: '1.5rem', fontWeight: 700, letterSpacing: '0.02em', textShadow: '0 2px 6px rgba(0,0,0,0.3)' }}>
                {cardName}
              </div>
              <div style={{ fontSize: '0.75rem', opacity: 0.7, letterSpacing: '0.03em', marginTop: '0.15rem' }}>כל ההטבות בבית אחד.</div>
            </div>
          )}
          <div style={{ fontFamily: "'Rubik', sans-serif", fontSize: '1rem', letterSpacing: '0.12em', opacity: 0.9 }}>
            {lastDigits} ···· ···· ····
          </div>
        </div>
      </div>
    </div>
  );
}

function BenefitLogo({ benefit }) {
  const [logoFailed, setLogoFailed] = useState(false);
  const fallbackLabel = String(benefit.name || '').trim().slice(0, 2) || 'לוגו';

  return (
    <div className="card-benefit-logo" aria-hidden="true">
      {benefit.logo && !logoFailed ? (
        <img src={benefit.logo} alt="" onError={() => setLogoFailed(true)} />
      ) : (
        <span>{fallbackLabel}</span>
      )}
    </div>
  );
}

function CardsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [chosen, setChosen] = useState(location.state?.chosen || null);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [benefitsModal, setBenefitsModal] = useState(null);
  const [benefits, setBenefits] = useState([]);
  const [benefitsLoading, setBenefitsLoading] = useState(false);
  const [benefitsError, setBenefitsError] = useState('');
  const [vipAudience, setVipAudience] = useState('men');
  const [form, setForm] = useState(location.state?.form || emptyOrderForm);
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (chosen && !submitted) {
      document.getElementById('purchase-flow')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(() => nameInputRef.current?.focus(), 450);
    }
  }, [chosen, submitted]);

  function handleChange(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  }

  const selectedCardTitle = chosen === 'vip-men'
    ? 'בית נאמן לגברים'
    : chosen === 'vip-women'
      ? 'בית נאמן לנשים'
      : cardTypes.find((card) => card.id === chosen)?.title;
  const selectedCardId = chosen === 'vip-men'
    ? 'beit-naaman-men'
    : chosen === 'vip-women'
      ? 'beit-naaman-women'
      : chosen === 'family'
        ? 'ben-bait'
        : chosen;

  const loadBenefits = async (card, cardId = card.benefitCardId) => {
    setBenefitsModal({ card, cardId });
    setBenefits([]);
    setBenefitsError('');
    setBenefitsLoading(true);
    try {
      const data = await getCardBenefits(cardId);
      setBenefits(data.benefits || []);
    } catch (requestError) {
      setBenefitsError(requestError.message);
    } finally {
      setBenefitsLoading(false);
    }
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const card = cardTypes.find((item) => item.id === (chosen?.startsWith('vip-') ? 'vip' : chosen));
      const data = await createCardOrder({
        ...form,
        cardId: selectedCardId,
        cardTitle: selectedCardTitle,
        cardPrice: Number(card?.price.replace(/[^\d.]/g, '') || 0),
        shippingFee: form.deliveryMethod === 'home_delivery' ? 25 : 0,
      });
      navigate(`/checkout/${data.order.id}`, { state: { order: data.order } });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section style={{ background: 'var(--ink)', color: 'white', padding: '3.5rem 0' }}>
        <div className="container">
          <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>הצטרפות</p>
          <h2 className="font-display" style={{ margin: '0 0 0.5rem', fontSize: 'clamp(1.8rem, 3.5vw, 2.4rem)', color: 'white' }}>הכרטיסים שלנו</h2>
          <p style={{ color: 'rgba(255,255,255,0.72)', margin: 0 }}>בחרו את המסלול שמתאים לכם — ניתן לשדרג בכל עת.</p>
        </div>
      </section>

      <section className="section-pad">
        <div className="container">
          <div className="grid-3 membership-card-grid">
            {cardTypes.map((card) => {
              const isBeitNaaman = card.id === 'vip';
              return (
                <div key={card.id} className="tile membership-plan" style={{ padding: '1.5rem', outline: chosen?.startsWith(card.id) ? '2px solid var(--teal)' : 'none' }}>
                  <CardVisual tone={card.tone} cardName={card.cardName} />
                  <h3 style={{ margin: '0 0 0.25rem', fontFamily: "'Frank Ruhl Libre', serif" }}>{card.title}</h3>
                  <p style={{ margin: '0 0 1rem', fontFamily: "'Rubik', sans-serif", fontSize: '1.35rem', fontWeight: 700, color: 'var(--gold)' }}>
                    {card.price} <span style={{ fontSize: '0.9rem', fontWeight: 400, color: 'var(--ink-soft)' }}>{card.period}</span>
                  </p>
                  {card.tagline ? <p className="card-tagline">{card.tagline}</p> : null}
                  {card.description ? <p className="card-description">{card.description}</p> : null}
                  <ul style={{ paddingRight: '1rem', margin: 0 }}>
                    {card.perks.map((perk) => <li key={perk} style={{ marginBottom: '0.3rem', fontSize: '0.92rem' }}>{perk}</li>)}
                  </ul>
                  <div className="card-actions">
                    <button className="btn-ghost" type="button" onClick={() => loadBenefits(card)}>צפייה בהטבות</button>
                    {isBeitNaaman ? (
                      <>
                        <div className="card-audience-picker" role="group" aria-label="בחירת מסלול בית נאמן">
                          <button className={vipAudience === 'men' ? 'active' : ''} type="button" onClick={() => setVipAudience('men')}>גברים</button>
                          <button className={vipAudience === 'women' ? 'active' : ''} type="button" onClick={() => setVipAudience('women')}>נשים</button>
                        </div>
                        <button className="btn-primary" type="button" onClick={() => setChosen(`vip-${vipAudience}`)}>הצטרפות לבית נאמן</button>
                      </>
                    ) : (
                      <button className="btn-primary" type="button" onClick={() => setChosen(card.id)}>הצטרפות לכרטיס</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <aside className="bulk-order-callout" aria-label="הזמנה מרוכזת לארגונים ומוסדות">
            <div>
              <p className="eyebrow">הזמנה מרוכזת</p>
              <h3 className="font-display">ארגונים ומוסדות</h3>
              <p>להזמנה מרוכזת של כרטיסי מועדון, נשמח לעמוד לרשותכם.</p>
            </div>
            <div className="bulk-order-actions">
              <a href="mailto:contact.jewishheart@gmail.com">contact.jewishheart@gmail.com</a>
              <a href="https://wa.me/972507216745" target="_blank" rel="noreferrer">WhatsApp: 0507216745</a>
            </div>
          </aside>
        </div>
      </section>

      {chosen && !submitted && (
        <section id="purchase-flow" style={{ background: 'var(--paper-dim)', padding: '3.5rem 0' }}>
          <div className="container" style={{ maxWidth: '520px' }}>
            <h3 className="font-display" style={{ marginBottom: '1.2rem' }}>
              הצטרפות — {selectedCardTitle}
            </h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h4 style={{ margin: 0 }}>פרטי מזמין הכרטיס</h4>
              <div><label className="label">שם המזמין</label><input ref={nameInputRef} className="field" name="purchaserName" required placeholder="ישראל ישראלי" value={form.purchaserName} onChange={handleChange} /></div>
              <div><label className="label">טלפון המזמין</label><input className="field" name="purchaserPhone" type="tel" required placeholder="050-0000000" value={form.purchaserPhone} onChange={handleChange} /></div>
              <div><label className="label">מייל המזמין</label><input className="field" name="purchaserEmail" type="email" required placeholder="mail@example.com" value={form.purchaserEmail} onChange={handleChange} /></div>
              <h4 style={{ margin: '0.75rem 0 0' }}>פרטי בעל הכרטיס</h4>
              <div><label className="label">שם מלא</label><input className="field" name="holderName" required placeholder="ישראל ישראלי" value={form.holderName} onChange={handleChange} /></div>
              <div><label className="label">תעודת זהות</label><input className="field" name="holderIdNumber" required placeholder="000000000" value={form.holderIdNumber} onChange={handleChange} /></div>
              <div><label className="label">כתובת מגורים</label><input className="field" name="holderAddress" required placeholder="רחוב, מספר, עיר" value={form.holderAddress} onChange={handleChange} /></div>
              <div><label className="label">טלפון נייד</label><input className="field" name="holderPhone" type="tel" required placeholder="050-0000000" value={form.holderPhone} onChange={handleChange} /></div>
              <div><label className="label">מייל</label><input className="field" name="holderEmail" type="email" required placeholder="mail@example.com" value={form.holderEmail} onChange={handleChange} /></div>
              <div><label className="label">השם שיונפק על הכרטיס</label><input className="field" name="holderCardName" required placeholder="כפי שיופיע על הכרטיס הפיזי" value={form.holderCardName} onChange={handleChange} /></div>
              <h4 style={{ margin: '0.75rem 0 0' }}>קבלת הכרטיס</h4>
              <p className="delivery-hint">בחרו איך תרצו לקבל את הכרטיס הפיזי.</p>
              <div className="delivery-options">
                <label className={`delivery-option ${form.deliveryMethod === 'home_delivery' ? 'selected' : ''}`}>
                  <input type="radio" name="deliveryMethod" value="home_delivery" checked={form.deliveryMethod === 'home_delivery'} onChange={handleChange} />
                  <span className="delivery-option-icon" aria-hidden="true">⌂</span>
                  <span><strong>משלוח עד הבית</strong><small>הכרטיס יישלח לכתובת בעל הכרטיס</small></span>
                  <b>+ ₪25</b>
                  <span className="delivery-check" aria-hidden="true">✓</span>
                </label>
                <label className={`delivery-option ${form.deliveryMethod === 'pickup' ? 'selected' : ''}`}>
                  <input type="radio" name="deliveryMethod" value="pickup" checked={form.deliveryMethod === 'pickup'} onChange={handleChange} />
                  <span className="delivery-option-icon" aria-hidden="true">⌖</span>
                  <span><strong>איסוף מנקודת חלוקה</strong><small>בחירה מתוך נקודות החלוקה שלנו</small></span>
                  <b>ללא עלות</b>
                  <span className="delivery-check" aria-hidden="true">✓</span>
                </label>
              </div>
              {form.deliveryMethod === 'pickup' && (
                <div>
                  <label className="label" htmlFor="pickup-point">בחירת נקודת חלוקה</label>
                  <select id="pickup-point" className="field delivery-select" name="pickupPoint" required value={form.pickupPoint} onChange={handleChange}>
                    <option value="">בחרו נקודה</option>
                    {pickupPoints.map((point) => <option key={point} value={point}>{point}</option>)}
                  </select>
                  <small className="field-help">הנקודות המוצגות הן הדגמה זמנית. הן יוחלפו בנקודות האמיתיות לפני ההשקה.</small>
                </div>
              )}
              {error && <p style={{ color: 'var(--coral)', margin: 0 }}>{error}</p>}
              <button className="btn-primary" type="submit" disabled={loading}>{loading ? 'מכין תשלום...' : 'אישור ותשלום'}</button>
            </form>
          </div>
        </section>
      )}

      {benefitsModal ? (
        <div className="card-benefits-modal-backdrop" role="presentation" onMouseDown={() => setBenefitsModal(null)}>
          <section className="card-benefits-modal" role="dialog" aria-modal="true" aria-labelledby="card-benefits-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className="card-benefits-modal-header">
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>הטבות הכרטיס</p>
                <h2 id="card-benefits-title" className="font-display" style={{ margin: '0.2rem 0 0' }}>{benefitsModal.card.cardName}</h2>
              </div>
              <button className="modal-close" type="button" onClick={() => setBenefitsModal(null)} aria-label="סגירת חלון ההטבות">×</button>
            </div>
            {benefitsModal.card.id === 'vip' ? (
              <div className="card-benefits-audience">
                <button className={benefitsModal.cardId === 'beit-naaman-men' ? 'active' : ''} type="button" onClick={() => loadBenefits(benefitsModal.card, 'beit-naaman-men')}>גברים</button>
                <button className={benefitsModal.cardId === 'beit-naaman-women' ? 'active' : ''} type="button" onClick={() => loadBenefits(benefitsModal.card, 'beit-naaman-women')}>נשים</button>
              </div>
            ) : null}
            {benefitsLoading ? <p>טוענים הטבות...</p> : null}
            {benefitsError ? <p style={{ color: 'var(--coral)' }}>{benefitsError}</p> : null}
            {!benefitsLoading && !benefitsError ? (
              <div className="card-benefits-list">
                {benefits.map((benefit) => (
                  <div key={benefit.id} className="card-benefit-item">
                    <BenefitLogo benefit={benefit} />
                    <div className="card-benefit-copy">
                      <strong>{benefit.name}</strong>
                      <span>{benefit.perk || benefit.benefitText}</span>
                    </div>
                  </div>
                ))}
                {benefits.length === 0 ? <p>הטבות למסלול זה יפורסמו בקרוב.</p> : null}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </>
  );
}

export default CardsPage;

