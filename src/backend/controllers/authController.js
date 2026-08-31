import { completeCardOrder, createCardOrder, getUserProfile, getUserTransactions, loginUser, registerUser, topupUser } from '../services/userService.js';
import { sendBusinessJoinLead, sendCardOrderConfirmation, sendContactLead, sendWelcomeEmail } from '../services/emailService.js';
import { assignUserCard, validateCardId } from '../services/cardService.js';

export async function registerController(req, res) {
  try {
    if (req.body.cardId && !(await validateCardId(req.body.cardId))) {
      const error = new Error('הכרטיס שנבחר לא נמצא');
      error.statusCode = 400;
      throw error;
    }
    const user = await registerUser(req.body);
    if (req.body.cardId) {
      await assignUserCard(user.id, req.body.cardId);
    }
    // send welcome email in background, don't block response
    sendWelcomeEmail({ name: user.name, email: user.email, cardNumber: user.cardNumber })
      .then(result => console.log('Email sent:', JSON.stringify(result)))
      .catch(err => console.error('Email error:', err.message));
    res.status(201).json({ success: true, user, token: 'demo-jwt-token' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בהרשמה' });
  }
}

export async function loginController(req, res) {
  try {
    const user = await loginUser(req.body.cardNumber);
    res.json({ success: true, user, token: 'demo-jwt-token' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בהתחברות' });
  }
}

export async function topupController(req, res) {
  try {
    const user = await topupUser(req.body.email, req.body.amount);
    res.json({ success: true, balance: user.balance });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינה' });
  }
}

export async function profileController(req, res) {
  try {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: 'חסר מייל משתמש' });
    }
    const user = await getUserProfile(email);
    if (!user) {
      return res.status(404).json({ error: 'משתמש לא נמצא' });
    }
    res.json({ user });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת פרופיל' });
  }
}

export async function transactionsController(req, res) {
  try {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: 'חסר מייל משתמש' });
    }
    return res.json({ transactions: await getUserTransactions(email) });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת הפעולות' });
  }
}

export async function createCardOrderController(req, res) {
  try {
    const order = await createCardOrder(req.body);
    res.status(201).json({ order, checkoutUrl: `/checkout/${order.id}` });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת ההזמנה' });
  }
}

export async function payCardOrderController(req, res) {
  try {
    const order = await completeCardOrder(req.params.orderId, req.body.paymentReference);
    sendCardOrderConfirmation({
      purchaserName: order.purchaserName,
      purchaserEmail: order.purchaserEmail,
      cardHolderName: order.holderName,
      cardNumber: order.cardNumber,
      cardTitle: order.cardTitle,
      totalAmount: order.totalAmount,
    }).catch((error) => console.error('Order confirmation email error:', error.message));
    res.json({ success: true, order });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בתשלום' });
  }
}

export async function businessJoinController(req, res) {
  try {
    const {
      businessName,
      ownerName,
      businessId,
      businessAddress,
      businessPhone,
      businessEmail,
      businessWhatsapp,
      offerMessage,
      productDetails,
    } = req.body || {};

    const requiredFields = [
      businessName,
      ownerName,
      businessId,
      businessAddress,
      businessPhone,
      businessEmail,
      businessWhatsapp,
      offerMessage,
      productDetails,
    ].map((value) => String(value || '').trim());

    if (requiredFields.some((value) => !value)) {
      return res.status(400).json({ error: 'יש למלא את כל פרטי טופס העסק' });
    }

    await sendBusinessJoinLead({
      businessName: requiredFields[0],
      ownerName: requiredFields[1],
      businessId: requiredFields[2],
      businessAddress: requiredFields[3],
      businessPhone: requiredFields[4],
      businessEmail: requiredFields[5],
      businessWhatsapp: requiredFields[6],
      offerMessage: requiredFields[7],
      productDetails: requiredFields[8],
    });

    return res.status(201).json({ success: true, message: 'הפנייה נשלחה בהצלחה' });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בשליחת הטופס' });
  }
}

export async function contactController(req, res) {
  try {
    const { name, phone, email, message } = req.body || {};
    const fields = [name, phone, email, message].map((value) => String(value || '').trim());

    if (fields.some((value) => !value)) {
      return res.status(400).json({ error: 'יש למלא את כל פרטי הפנייה' });
    }

    await sendContactLead({ name: fields[0], phone: fields[1], email: fields[2], message: fields[3] });
    return res.status(201).json({ success: true, message: 'הפנייה נשלחה בהצלחה' });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בשליחת הפנייה' });
  }
}
