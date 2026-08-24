import { Resend } from 'resend';

let resend = null;

function getResend() {
  if (!resend) {
    const apiKey = process.env.RESEND_API_KEY;
    if (apiKey) {
      resend = new Resend(apiKey);
    } else {
      console.warn('⚠️ RESEND_API_KEY not set - email sending disabled');
      return null;
    }
  }
  return resend;
}

export async function sendWelcomeEmail({ name, email, cardNumber }) {
  const emailClient = getResend();
  if (!emailClient) return console.log('Email skipped (no API key)');
  
  await emailClient.emails.send({
    from: 'הלב היהודי <onboarding@resend.dev>',
    to: email,
    reply_to: 'noreply@hayitron.co.il',
    subject: 'ברוכים הבאים להלב היהודי! 🎉',
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #171B2E;">ברוכים הבאים להלב היהודי!</h1>
        <p style="font-size: 16px;">שלום <strong>${name}</strong>,</p>
        <p style="font-size: 16px;">ההרשמה שלך הושלמה בהצלחה 🎉</p>
        <div style="background: #F8F6F0; border-radius: 8px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0; font-size: 14px; color: #555;">מספר כרטיס:</p>
          <p style="margin: 4px 0 0; font-size: 20px; font-weight: bold; color: #C9A050; letter-spacing: 2px;">${cardNumber}</p>
        </div>
        <p style="font-size: 16px;">כעת תוכלי ליהנות מכל הטבות המועדון באלפי בתי עסק ברחבי הארץ.</p>
        <p style="color: #888; font-size: 13px; margin-top: 30px;">הלב היהודי — כי אתם מגיעים ליותר</p>
      </div>
    `,
  });
}

export async function sendCardOrderConfirmation({ purchaserName, purchaserEmail, cardHolderName, cardNumber, cardTitle, totalAmount }) {
  const emailClient = getResend();
  if (!emailClient) return console.log('Email skipped (no API key)');

  await emailClient.emails.send({
    from: 'הלב היהודי <onboarding@resend.dev>',
    to: purchaserEmail,
    reply_to: 'noreply@hayitron.co.il',
    subject: 'אישור תשלום והצטרפות למועדון הלב היהודי',
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #171B2E;">התשלום התקבל בהצלחה</h1>
        <p style="font-size: 16px;">שלום <strong>${purchaserName}</strong>,</p>
        <p style="font-size: 16px;">הכרטיס של <strong>${cardHolderName}</strong> הוזמן בהצלחה.</p>
        <div style="background: #F8F6F0; border-radius: 8px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0 0 8px; font-size: 14px; color: #555;">${cardTitle}</p>
          <p style="margin: 0 0 8px; font-size: 20px; font-weight: bold; color: #C9A050; letter-spacing: 2px;">${cardNumber}</p>
          <p style="margin: 0; font-size: 14px; color: #555;">סה״כ לתשלום: ₪${totalAmount}</p>
        </div>
        <p style="color: #888; font-size: 13px; margin-top: 30px;">הלב היהודי — כי אתם מגיעים ליותר</p>
      </div>
    `,
  });
}

export async function sendBusinessJoinLead({ businessName, ownerName, businessId, businessAddress, businessPhone, businessEmail, businessWhatsapp, offerMessage, productDetails }) {
  const emailClient = getResend();
  if (!emailClient) {
    return {
      delivered: 0,
      skipped: 1,
      provider: 'disabled',
    };
  }

  const result = await emailClient.emails.send({
    from: 'הלב היהודי <onboarding@resend.dev>',
    to: 'contact.jewishheart@gmail.com',
    reply_to: businessEmail,
    subject: `פניית הצטרפות עסק חדשה: ${businessName}`,
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 720px; margin: 0 auto; padding: 24px; color: #1f2740;">
        <h1 style="color: #171B2E; margin: 0 0 16px;">פניית הצטרפות עסק חדשה</h1>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tbody>
            <tr><td style="padding: 8px 0; font-weight: 700;">שם העסק</td><td style="padding: 8px 0;">${businessName}</td></tr>
            <tr><td style="padding: 8px 0; font-weight: 700;">שם בעל העסק</td><td style="padding: 8px 0;">${ownerName}</td></tr>
            <tr><td style="padding: 8px 0; font-weight: 700;">ח.פ העסק</td><td style="padding: 8px 0;">${businessId}</td></tr>
            <tr><td style="padding: 8px 0; font-weight: 700;">כתובת העסק</td><td style="padding: 8px 0;">${businessAddress}</td></tr>
            <tr><td style="padding: 8px 0; font-weight: 700;">טלפון העסק</td><td style="padding: 8px 0;">${businessPhone}</td></tr>
            <tr><td style="padding: 8px 0; font-weight: 700;">מייל</td><td style="padding: 8px 0;">${businessEmail}</td></tr>
            <tr><td style="padding: 8px 0; font-weight: 700;">וואצפ</td><td style="padding: 8px 0;">${businessWhatsapp}</td></tr>
          </tbody>
        </table>
        <div style="background: #F8F6F0; border-radius: 10px; padding: 16px; margin-bottom: 12px;">
          <h3 style="margin: 0 0 8px;">מה תרצו להציע לנו ואנחנו נחזור אליכם</h3>
          <p style="margin: 0; white-space: pre-wrap;">${offerMessage}</p>
        </div>
        <div style="background: #F8F6F0; border-radius: 10px; padding: 16px;">
          <h3 style="margin: 0 0 8px;">פרטי המוצר של העסק</h3>
          <p style="margin: 0; white-space: pre-wrap;">${productDetails}</p>
        </div>
      </div>
    `,
  });

  return {
    delivered: 1,
    skipped: 0,
    provider: 'resend',
    result,
  };
}

export async function sendContactLead({ name, phone, email, message }) {
  const emailClient = getResend();
  if (!emailClient) {
    return {
      delivered: 0,
      skipped: 1,
      provider: 'disabled',
    };
  }

  const result = await emailClient.emails.send({
    from: 'הלב היהודי <onboarding@resend.dev>',
    to: 'contact.jewishheart@gmail.com',
    reply_to: email,
    subject: `פנייה חדשה באתר: ${name}`,
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 720px; margin: 0 auto; padding: 24px; color: #1f2740;">
        <h1 style="color: #171B2E; margin: 0 0 16px;">פנייה חדשה מטופס צור קשר</h1>
        <p><strong>שם:</strong> ${name}</p>
        <p><strong>טלפון:</strong> ${phone}</p>
        <p><strong>מייל:</strong> ${email}</p>
        <div style="background: #F8F6F0; border-radius: 10px; padding: 16px; margin-top: 20px;">
          <h3 style="margin: 0 0 8px;">תוכן הפנייה</h3>
          <p style="margin: 0; white-space: pre-wrap;">${message}</p>
        </div>
      </div>
    `,
  });

  return { delivered: 1, skipped: 0, provider: 'resend', result };
}

export async function sendBulkBroadcast({ recipients, subject, body }) {
  const emailClient = getResend();
  if (!emailClient) {
    return {
      delivered: 0,
      skipped: recipients.length,
      provider: 'disabled',
    };
  }

  if (!recipients.length) {
    return {
      delivered: 0,
      skipped: 0,
      provider: 'resend',
      result: null,
      providerError: null,
    };
  }

  try {
    const result = await emailClient.emails.send({
      from: 'הלב היהודי <onboarding@resend.dev>',
      to: recipients,
      reply_to: 'noreply@hayitron.co.il',
      subject,
      html: `
        <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px;">
          <h1 style="color: #171B2E; margin-bottom: 16px;">${subject}</h1>
          <div style="font-size: 16px; line-height: 1.7; color: #1f2740; white-space: pre-wrap;">${body}</div>
          <p style="color: #888; font-size: 13px; margin-top: 32px;">נשלח ממערכת הניהול של הלב היהודי</p>
        </div>
      `,
    });

    return {
      delivered: recipients.length,
      skipped: 0,
      provider: 'resend',
      result,
      providerError: null,
    };
  } catch (error) {
    return {
      delivered: 0,
      skipped: recipients.length,
      provider: 'resend',
      result: null,
      providerError: error?.message || 'Unknown resend error',
    };
  }
}
