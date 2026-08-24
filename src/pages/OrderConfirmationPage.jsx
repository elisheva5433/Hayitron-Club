import { useLocation, useNavigate } from 'react-router-dom';

function OrderConfirmationPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const order = state?.order;

  if (!order) {
    return <section className="section-pad"><div className="container checkout-empty"><h2 className="font-display">האישור לא נמצא</h2><p>לא ניתן להציג את פרטי ההזמנה. אפשר להתחיל הזמנה חדשה.</p><button className="btn-primary" type="button" onClick={() => navigate('/cards')}>חזרה לכרטיסים</button></div></section>;
  }

  return (
    <section className="confirmation-page section-pad">
      <div className="container confirmation-card">
        <div className="confirmation-mark" aria-hidden="true">✓</div>
        <p className="eyebrow">שלב 3 מתוך 3</p>
        <h1 className="font-display">התשלום אושר בהצלחה</h1>
        <p className="confirmation-lead">הכרטיס של {order.holderName} הונפק, ואישור ההזמנה נשלח למייל של {order.purchaserName}.</p>
        <div className="confirmation-details">
          <span>מספר הכרטיס</span><strong>{order.cardNumber}</strong>
        </div>
        <div className="confirmation-details"><span>סוג הכרטיס</span><strong>{order.cardTitle}</strong></div>
        <button className="btn-primary" type="button" onClick={() => navigate('/personal')}>כניסה לאזור האישי</button>
      </div>
    </section>
  );
}

export default OrderConfirmationPage;