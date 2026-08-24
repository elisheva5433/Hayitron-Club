const faqItems = [
  {
    question: 'כאן תופיע השאלה הראשונה',
    answer: 'כאן תופיע התשובה לשאלה הראשונה. החליפו את הטקסט הזה בתוכן שלכם.',
  },
  {
    question: 'כאן תופיע שאלה נוספת',
    answer: 'כאן תופיע התשובה לשאלה הנוספת. אפשר להוסיף שאלות נוספות למערך faqItems.',
  },
];

function FaqPage() {
  return (
    <>
      <section style={{ background: 'var(--ink)', color: 'white', padding: '3.5rem 0' }}>
        <div className="container">
          <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>מידע ועזרה</p>
          <h1 className="font-display" style={{ margin: 0, fontSize: 'clamp(1.8rem, 3.5vw, 2.4rem)', color: 'white' }}>שאלות ותשובות</h1>
          <p style={{ color: 'rgba(255,255,255,0.72)', margin: '0.75rem 0 0' }}>תשובות לשאלות הנפוצות של חברי המועדון.</p>
        </div>
      </section>

      <section className="section-pad">
        <div className="container" style={{ maxWidth: '820px' }}>
          <div style={{ display: 'grid', gap: '1rem' }}>
            {faqItems.map((item) => (
              <details key={item.question} style={{ border: '1px solid var(--line)', background: 'var(--paper)', padding: '1.1rem 1.25rem' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--ink)' }}>{item.question}</summary>
                <p style={{ color: 'var(--ink-soft)', lineHeight: 1.8, margin: '0.9rem 0 0' }}>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default FaqPage;