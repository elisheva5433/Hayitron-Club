import { findUserByEmail } from '../services/userService.js';
import { verifyAdminToken } from '../services/adminAuthService.js';


// Real RBAC guard for the admin portal: verifies a signed JWT and re-checks the
// user's role in the database on every request (in case it was revoked since login).
export async function requireAdminJwt(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'נדרשת התחברות מנהל' });
  }

  try {
    const payload = verifyAdminToken(token);
    if (payload.role !== 'admin') {
      return res.status(403).json({ error: 'הגישה מוגבלת למנהלים בלבד' });
    }

    const user = await findUserByEmail(payload.email);
    if (!user || user.role !== 'admin' || user.status !== 'active') {
      return res.status(403).json({ error: 'הגישה מוגבלת למנהלים בלבד' });
    }

    req.adminUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    next();
  } catch {
    return res.status(401).json({ error: 'החיבור פג תוקף, יש להתחבר מחדש' });
  }
}

