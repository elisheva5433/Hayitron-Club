function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function validateCardPayload(card = {}) {
  const cardNumber = onlyDigits(card.cardNumber);
  const expMonth = onlyDigits(card.expMonth);
  const expYear = onlyDigits(card.expYear);
  const cvv = onlyDigits(card.cvv);
  const holderName = String(card.holderName || '').trim();

  if (cardNumber.length < 12 || cardNumber.length > 19) {
    const error = new Error('מספר כרטיס אשראי לא תקין');
    error.statusCode = 400;
    throw error;
  }
  if (!/^(0[1-9]|1[0-2])$/.test(expMonth)) {
    const error = new Error('חודש תפוגה לא תקין');
    error.statusCode = 400;
    throw error;
  }
  if (!/^(?:\d{2}|\d{4})$/.test(expYear)) {
    const error = new Error('שנת תפוגה לא תקינה');
    error.statusCode = 400;
    throw error;
  }
  if (cvv.length < 3 || cvv.length > 4) {
    const error = new Error('קוד אבטחה לא תקין');
    error.statusCode = 400;
    throw error;
  }
  if (!holderName) {
    const error = new Error('יש להזין שם בעל הכרטיס');
    error.statusCode = 400;
    throw error;
  }

  return {
    cardNumber,
    expMonth,
    expYear,
    cvv,
    holderName,
  };
}

async function chargeViaExternalProvider({ amount, card, buyer }) {
  const endpoint = String(process.env.PAYMENT_PROVIDER_URL || '').trim();
  const apiKey = String(process.env.PAYMENT_PROVIDER_API_KEY || '').trim();
  if (!endpoint || !apiKey) {
    const error = new Error('ספק סליקה חיצוני אינו מוגדר');
    error.statusCode = 503;
    throw error;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      amount,
      currency: 'ILS',
      card,
      buyer,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.approved === false) {
    const error = new Error(data.error || 'עסקת אשראי נדחתה על ידי ספק הסליקה');
    error.statusCode = 402;
    throw error;
  }

  return {
    provider: 'external',
    transactionId: String(data.transactionId || `ext-${Date.now()}`),
    reference: String(data.reference || data.transactionId || `ext-${Date.now()}`),
    approved: true,
  };
}

function chargeViaDemoProvider({ amount }) {
  return {
    provider: 'demo',
    transactionId: `demo-tx-${Date.now()}`,
    reference: `demo-ref-${Date.now()}`,
    approved: amount > 0,
  };
}

export async function chargeCreditCard({ amount, card, buyer }) {
  const normalizedCard = validateCardPayload(card);
  const mode = String(process.env.PAYMENT_PROVIDER_MODE || 'demo').trim().toLowerCase();

  const chargeResult = mode === 'external'
    ? await chargeViaExternalProvider({ amount, card: normalizedCard, buyer })
    : chargeViaDemoProvider({ amount, card: normalizedCard, buyer });

  if (!chargeResult.approved) {
    const error = new Error('עסקת אשראי נדחתה');
    error.statusCode = 402;
    throw error;
  }

  return {
    ...chargeResult,
    cardLast4: normalizedCard.cardNumber.slice(-4),
    cardHolderName: normalizedCard.holderName,
    expMonth: normalizedCard.expMonth,
    expYear: normalizedCard.expYear,
  };
}
