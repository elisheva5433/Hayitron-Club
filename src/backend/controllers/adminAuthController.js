import {
  findUserByEmail,
  verifyAdminCredentials,
  setTwoFactorSecret,
  enableTwoFactor,
  disableTwoFactor,
  createAuditLog,
} from '../services/userService.js';
import {
  generateTwoFactorSecret,
  generateTwoFactorQrCode,
  signAdminToken,
  verifyTwoFactorToken,
} from '../services/adminAuthService.js';

export async function adminLoginController(req, res) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const totpCode = req.body.totpCode ? String(req.body.totpCode).trim() : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'יש להזין אימייל וסיסמה' });
    }

    const user = await verifyAdminCredentials(email, password);
    if (!user) {
      // Same generic error whether the email or the password is wrong, to avoid user enumeration.
      return res.status(401).json({ error: 'פרטי ההתחברות שגויים' });
    }

    if (user.twoFactorEnabled) {
      if (!totpCode) {
        return res.json({ success: true, requiresTwoFactor: true });
      }
      if (!(await verifyTwoFactorToken(user.twoFactorSecret, totpCode))) {
        return res.status(401).json({ error: 'קוד האימות הדו-שלבי שגוי' });
      }
    }

    const token = signAdminToken(user);
    await createAuditLog({ actorEmail: user.email, action: 'ADMIN_LOGIN', entityType: 'admin_session', entityId: String(user.id) });

    return res.json({
      success: true,
      token,
      admin: { id: user.id, name: user.name, email: user.email, role: user.role, twoFactorEnabled: user.twoFactorEnabled },
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בהתחברות' });
  }
}

export async function adminMeController(req, res) {
  const user = await findUserByEmail(req.adminUser.email);
  if (!user) return res.status(404).json({ error: 'משתמש לא נמצא' });
  return res.json({ admin: { id: user.id, name: user.name, email: user.email, role: user.role, twoFactorEnabled: user.twoFactorEnabled } });
}

export async function twoFactorSetupController(req, res) {
  try {
    const { secret, otpauthUrl } = generateTwoFactorSecret(req.adminUser.email);
    await setTwoFactorSecret(req.adminUser.email, secret);
    const qrCode = await generateTwoFactorQrCode(otpauthUrl);
    return res.json({ secret, otpauthUrl, qrCode });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'שגיאה בהפעלת אימות דו-שלבי' });
  }
}

export async function twoFactorEnableController(req, res) {
  try {
    const user = await findUserByEmail(req.adminUser.email);
    const code = String(req.body.totpCode || '').trim();
    if (!user?.twoFactorSecret || !(await verifyTwoFactorToken(user.twoFactorSecret, code))) {
      return res.status(400).json({ error: 'קוד האימות שגוי' });
    }
    await enableTwoFactor(req.adminUser.email);
    await createAuditLog({ actorEmail: req.adminUser.email, action: 'ADMIN_2FA_ENABLED', entityType: 'admin_session', entityId: String(user.id) });
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'שגיאה באישור קוד' });
  }
}

export async function twoFactorDisableController(req, res) {
  try {
    await disableTwoFactor(req.adminUser.email);
    await createAuditLog({ actorEmail: req.adminUser.email, action: 'ADMIN_2FA_DISABLED', entityType: 'admin_session', entityId: String(req.adminUser.id) });
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'שגיאה בביטול אימות דו-שלבי' });
  }
}
