import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { payCardOrder } from '../services/api.js';

function CheckoutPage() {
  const { orderId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const order = state?.order;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handlePayment() {
    setLoading(true);
    setError('');
    try {
      const data = await payCardOrder(orderId);
      navigate(`/order-confirmation/${orderId}`, { replace: true, state: { order: data.order } });
    } catch (paymentError) {
      setError(paymentError.message);
    } finally {
      setLoading(false);
    }
  }

  if (!order) {
    return <section className="section-pad"><div className="container checkout-empty"><h2 className="font-display">לא נמצאה הזמנה</h2><p>יש להתחיל את תהליך ההצטרפות מחדש.</p><button className="btn-primary" type="button" onClick={() => navigate('/cards')}>חזרה לכרטיסים</button></div></section>;
  }

  return (
    <section className="checkout-page section-pad">
      <div className="container checkout-layout">
        <div>
          <p className="eyebrow">שלב 2 מתוך 3</p>
          <h1 className="font-display checkout-title">סליקת אשראי</h1>
          <p className="checkout-lead">השלימו את התשלום כדי להנפיק את הכרטיס.</p>
          <div className="checkout-demo-note"><strong>סביבת הדגמה</strong><span>זהו מסך סליקה מדומה. בחיבור לספק אמיתי תופנו לדף המאובטח שלו.</span></div>
          {error ? <p className="checkout-error" role="alert">{error}</p> : null}
          <button className="btn-primary checkout-submit" type="button" disabled={loading} onClick={handlePayment}>{loading ? 'מעבד תשלום...' : 'אישור תשלום מאובטח'}</button>
          <button className="btn-ghost checkout-back" type="button" onClick={() => navigate('/cards', { state: { chosen: order.cardId === 'beit-naaman-men' || order.cardId === 'beit-naaman-women' ? `vip-${order.cardId.endsWith('men') ? 'men' : 'women'}` : order.cardId, form: { purchaserName: order.purchaserName, purchaserPhone: order.purchaserPhone, purchaserEmail: order.purchaserEmail, holderName: order.holderName, holderIdNumber: order.holderIdNumber, holderAddress: order.holderAddress, holderPhone: order.holderPhone, holderEmail: order.holderEmail, holderCardName: order.holderCardName, deliveryMethod: order.deliveryMethod, pickupPoint: order.pickupPoint || '' } } })}>חזרה לטופס</button>
        </div>
        <aside className="checkout-summary">
          <p className="eyebrow">סיכום הזמנה</p>
          <h2 className="font-display">{order.cardTitle}</h2>
          <div className="checkout-summary-row"><span>כרטיס</span><strong>₪{order.cardPrice}</strong></div>
          <div className="checkout-summary-row"><span>קבלת הכרטיס</span><strong>{order.deliveryMethod === 'home_delivery' ? 'משלוח עד הבית' : 'איסוף מנקודה'}</strong></div>
          <div className="checkout-summary-total"><span>סה״כ לתשלום</span><strong>₪{order.totalAmount}</strong></div>
        </aside>
      </div>
    </section>
  );
}

export default CheckoutPage;