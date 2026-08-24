import fs from 'node:fs';
import path from 'node:path';
import { getDatabase } from '../db/database.js';
import { verifyPassword } from './adminAuthService.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const LEGACY_CARD_ALIASES = new Map([['4291883011224457', 'noa@example.com']]);

function mapUser(row) {
  if (!row) return null;
  return { id: row.id, name: row.name, email: row.email, password: row.password, cardNumber: row.cardNumber, idNumber: row.idNumber, address: row.address, phone: row.phone, cardName: row.cardName, balance: row.balance, status: row.status, role: row.role || 'user', twoFactorSecret: row.twoFactorSecret, twoFactorEnabled: Boolean(row.twoFactorEnabled) };
}

function sanitizeUser(row) {
  const user = mapUser(row);
  return user ? { ...user, password: undefined } : null;
}

async function one(db, sql, values = []) {
  return (await db.query(sql, values)).rows[0];
}

async function nextCardNumber(db) {
  for (let suffix = 1; suffix <= 9999; suffix += 1) {
    const cardNumber = `4291 0000 0000 ${String(suffix).padStart(4, '0')}`;
    const used = await one(db, 'SELECT 1 FROM card_orders WHERE cardnumber = ? UNION SELECT 1 FROM users WHERE cardnumber = ?', [cardNumber, cardNumber]);
    if (!used) return cardNumber;
  }
  throw new Error('לא ניתן להנפיק מספר כרטיס חדש');
}

export async function getAllUsers() {
  const db = await getDatabase();
  const { rows } = await db.query('SELECT * FROM users ORDER BY id');
  return rows.map(sanitizeUser);
}

export async function getCardOrders() {
  const db = await getDatabase();
  return (await db.query('SELECT * FROM card_orders ORDER BY createdat DESC, id DESC')).rows;
}

export async function createCardOrder({ cardId, cardTitle, cardPrice, purchaserName, purchaserPhone, purchaserEmail, holderName, holderIdNumber, holderAddress, holderPhone, holderEmail, holderCardName, deliveryMethod, pickupPoint = '', shippingFee = 0 }) {
  const db = await getDatabase();
  const values = [cardId, cardTitle, purchaserName, purchaserPhone, purchaserEmail, holderName, holderIdNumber, holderAddress, holderPhone, holderEmail, holderCardName, deliveryMethod, pickupPoint, Number(shippingFee) || 0, Number(cardPrice) || 0];
  const requiredValues = values.slice(0, 12).concat(deliveryMethod === 'pickup' ? pickupPoint : 'valid');
  if (requiredValues.some((value) => !String(value || '').trim()) || !['home_delivery', 'pickup'].includes(deliveryMethod)) {
    const error = new Error('יש למלא את כל פרטי ההזמנה'); error.statusCode = 400; throw error;
  }
  const totalAmount = values[13] + values[14];
  return one(db, 'INSERT INTO card_orders (cardid, cardtitle, purchasername, purchaserphone, purchaseremail, holdername, holderidnumber, holderaddress, holderphone, holderemail, holdercardname, deliverymethod, pickuppoint, shippingfee, cardprice, totalamount) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *', [...values, totalAmount]);
}

export async function completeCardOrder(orderId, paymentReference = `demo-${Date.now()}`) {
  const db = await getDatabase();
  const order = await one(db, 'SELECT * FROM card_orders WHERE id = ?', [orderId]);
  if (!order) { const error = new Error('ההזמנה לא נמצאה'); error.statusCode = 404; throw error; }
  if (order.paymentStatus === 'paid') return order;
  const cardNumber = await nextCardNumber(db);
  const existingHolder = await one(db, 'SELECT id FROM users WHERE email = ?', [order.holderEmail]);
  if (!existingHolder) {
    const user = await one(db, "INSERT INTO users (name, email, password, cardnumber, idnumber, address, phone, cardname, balance, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'active') RETURNING id", [order.holderName, order.holderEmail, 'card-login', cardNumber, order.holderIdNumber, order.holderAddress, order.holderPhone, order.holderCardName]);
    await db.query('INSERT INTO user_cards (userid, cardid) VALUES (?, ?)', [user.id, order.cardId]);
  }
  return one(db, "UPDATE card_orders SET cardnumber = ?, paymentstatus = 'paid', paymentreference = ?, paidat = CURRENT_TIMESTAMP WHERE id = ? RETURNING *", [cardNumber, paymentReference, orderId]);
}

export async function createAuditLog({ actorEmail, action, entityType, entityId = '', details = {} }) {
  const db = await getDatabase();
  return one(db, 'INSERT INTO audit_logs (actoremail, action, entitytype, entityid, details) VALUES (?, ?, ?, ?, ?) RETURNING *', [actorEmail, action, entityType, String(entityId || ''), JSON.stringify(details || {})]);
}

export async function getAuditLogs(limit = 100) {
  const db = await getDatabase();
  const { rows } = await db.query('SELECT * FROM audit_logs ORDER BY createdat DESC, id DESC LIMIT ?', [Math.min(Math.max(Number(limit) || 50, 1), 300)]);
  return rows.map((row) => ({ ...row, details: (() => { try { return row.details ? JSON.parse(row.details) : {}; } catch { return {}; } })() }));
}

export async function findUserByEmail(email) {
  const db = await getDatabase();
  return mapUser(await one(db, 'SELECT * FROM users WHERE email = ?', [email]));
}

export async function verifyAdminCredentials(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);
  if (!user || user.role !== 'admin' || user.status !== 'active') return null;

  const isValid = await verifyPassword(password, user.password);
  if (!isValid) return null;

  return user;
}

export async function setTwoFactorSecret(email, secret) {
  const db = await getDatabase();
  await db.query('UPDATE users SET twofasecret = ?, twofaenabled = FALSE WHERE email = ?', [secret, email]);
}

export async function enableTwoFactor(email) {
  const db = await getDatabase();
  await db.query('UPDATE users SET twofaenabled = TRUE WHERE email = ?', [email]);
}

export async function disableTwoFactor(email) {
  const db = await getDatabase();
  await db.query('UPDATE users SET twofasecret = NULL, twofaenabled = FALSE WHERE email = ?', [email]);
}

export async function registerUser({ name, email, password, cardNumber, idNumber, address, phone, cardName }) {
  const db = await getDatabase();
  const normalized = { name: String(name || '').trim(), email: String(email || '').trim().toLowerCase(), idNumber: String(idNumber || '').trim(), address: String(address || '').trim(), phone: String(phone || '').trim(), cardName: String(cardName || '').trim() };
  if (!normalized.name || !EMAIL_REGEX.test(normalized.email) || !normalized.idNumber || !normalized.address || !normalized.phone || !normalized.cardName) { const error = new Error('יש למלא את כל פרטי ההצטרפות כנדרש'); error.statusCode = 400; throw error; }
  if (await one(db, 'SELECT 1 FROM users WHERE email = ?', [normalized.email])) { const error = new Error('משתמש כבר קיים'); error.statusCode = 400; throw error; }
  const user = await one(db, "INSERT INTO users (name, email, password, cardnumber, idnumber, address, phone, cardname, balance, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'active') RETURNING *", [normalized.name, normalized.email, password || 'card-login', cardNumber || await nextCardNumber(db), normalized.idNumber, normalized.address, normalized.phone, normalized.cardName]);
  return mapUser(user);
}

export async function loginUser(cardNumber) {
  const db = await getDatabase();
  const normalizedCardNumber = String(cardNumber || '').replace(/\D/g, '');
  let row = await one(db, "SELECT * FROM users WHERE regexp_replace(cardnumber, '[ -]', '', 'g') = ?", [normalizedCardNumber]);
  if (!row && LEGACY_CARD_ALIASES.has(normalizedCardNumber)) row = await one(db, 'SELECT * FROM users WHERE email = ?', [LEGACY_CARD_ALIASES.get(normalizedCardNumber)]);
  if (row) return mapUser(row);
  const order = await one(db, "SELECT card_orders.*, users.id AS userid FROM card_orders JOIN users ON users.email = card_orders.holderemail WHERE card_orders.paymentstatus = 'paid' AND regexp_replace(card_orders.cardnumber, '[ -]', '', 'g') = ? ORDER BY card_orders.id DESC", [normalizedCardNumber]);
  if (order) return { ...mapUser(await one(db, 'SELECT * FROM users WHERE id = ?', [order.userId])), cardNumber: order.cardNumber, cardName: order.holderCardName };
  const error = new Error('כרטיס לא קיים'); error.statusCode = 401; throw error;
}

export async function topupUser(email, amount) {
  const db = await getDatabase();
  const user = await one(db, 'SELECT * FROM users WHERE email = ?', [email]);
  if (!user) { const error = new Error('משתמש לא נמצא'); error.statusCode = 404; throw error; }
  const balance = Number(user.balance) + Number(amount || 0);
  await db.query('UPDATE users SET balance = ? WHERE email = ?', [balance, email]);
  await db.query('INSERT INTO transactions (useremail, businessname, category, region, amount) VALUES (?, ?, ?, ?, ?)', [email, 'טעינת כרטיס', 'טעינה', 'כל הארץ', Number(amount || 0)]);
  return mapUser(await one(db, 'SELECT * FROM users WHERE email = ?', [email]));
}

export async function getUserTransactions(email, limit = 10) {
  const db = await getDatabase();
  return (await db.query('SELECT id, businessname, category, region, amount, createdat FROM transactions WHERE useremail = ? ORDER BY createdat DESC, id DESC LIMIT ?', [String(email || '').trim().toLowerCase(), Math.min(Math.max(Number(limit) || 10, 1), 50)])).rows;
}

export async function updateUserStatus(userId, status) {
  const db = await getDatabase();
  return sanitizeUser(await one(db, 'UPDATE users SET status = ? WHERE id = ? RETURNING *', [status, userId]));
}

export async function creditUser(userId, amount) {
  const db = await getDatabase();
  const user = await one(db, 'SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) { const error = new Error('משתמש לא נמצא'); error.statusCode = 404; throw error; }
  return sanitizeUser(await one(db, 'UPDATE users SET balance = ? WHERE id = ? RETURNING *', [Number(user.balance) + Number(amount || 0), userId]));
}

export async function getAdminSummary() {
  const db = await getDatabase();
  const userStats = await one(db, "SELECT COUNT(*) AS totalusers, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeusers, SUM(balance) AS totalbalance FROM users");
  const [votes, banners, setting, broadcasts, volume, categories, regions, businesses, posts, groups, surveys] = await Promise.all([
    db.query('SELECT optionid, count FROM votes ORDER BY count DESC'), db.query('SELECT * FROM banners ORDER BY id DESC'), db.query('SELECT value FROM admin_settings WHERE key = ?', ['votingOpen']), db.query('SELECT * FROM broadcast_messages ORDER BY createdat DESC LIMIT 5'), db.query('SELECT COALESCE(SUM(amount), 0) AS total FROM transactions'), db.query('SELECT category AS label, SUM(amount) AS total FROM transactions GROUP BY category ORDER BY total DESC'), db.query('SELECT region AS label, SUM(amount) AS total FROM transactions GROUP BY region ORDER BY total DESC'), db.query('SELECT businessname AS label, SUM(amount) AS total FROM transactions GROUP BY businessname ORDER BY total DESC LIMIT 5'), db.query('SELECT * FROM community_posts ORDER BY createdat DESC LIMIT 20'), db.query('SELECT * FROM purchase_groups ORDER BY createdat DESC'), db.query('SELECT s.id, s.title, s.status, a.label, a.count FROM surveys s LEFT JOIN survey_answers a ON a.surveyid = s.id ORDER BY s.id DESC, a.count DESC'),
  ]);
  const groupedSurveys = Object.values(surveys.rows.reduce((all, row) => { if (!all[row.id]) all[row.id] = { id: row.id, title: row.title, status: row.status, answers: [] }; if (row.label) all[row.id].answers.push({ label: row.label, count: row.count }); return all; }, {}));
  return { kpis: { totalUsers: Number(userStats.totalUsers || 0), activeUsers: Number(userStats.activeUsers || 0), issuedCards: Number(userStats.totalUsers || 0), activeCards: Number(userStats.activeUsers || 0), totalVolume: Number(volume.rows[0].total || 0), totalBalance: Number(userStats.totalbalance || 0) }, votes: votes.rows, votingOpen: setting.rows[0]?.value === '1', banners: banners.rows, broadcasts: broadcasts.rows, charts: { categories: categories.rows, regions: regions.rows, businesses: businesses.rows }, posts: posts.rows, purchaseGroups: groups.rows, surveys: groupedSurveys };
}

export async function setVotingWindow(isOpen) { const db = await getDatabase(); await db.query('INSERT INTO admin_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', ['votingOpen', isOpen ? '1' : '0']); return { votingOpen: isOpen }; }
export async function getBanners() { return (await (await getDatabase()).query('SELECT * FROM banners ORDER BY id DESC')).rows; }
export async function createBanner({ title, placement, imagePath = '', imageBase64 = '' }) { const db = await getDatabase(); let resolvedImagePath = imagePath; if (imageBase64) { const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads'); fs.mkdirSync(uploadsDir, { recursive: true }); const matches = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/); if (matches) { const fileName = `banner-${Date.now()}.${matches[1].split('/')[1].replace('jpeg', 'jpg')}`; fs.writeFileSync(path.join(uploadsDir, fileName), Buffer.from(matches[2], 'base64')); resolvedImagePath = `/uploads/${fileName}`; } } return one(db, 'INSERT INTO banners (title, placement, imagepath, status) VALUES (?, ?, ?, ?) RETURNING *', [title, placement, resolvedImagePath, 'draft']); }
export async function updateBannerStatus(bannerId, status) { return one(await getDatabase(), 'UPDATE banners SET status = ? WHERE id = ? RETURNING *', [status, bannerId]); }
export async function createBroadcast({ subject, body }) { const db = await getDatabase(); const recipients = await one(db, "SELECT COUNT(*) AS count FROM users WHERE status = 'active'"); return one(db, 'INSERT INTO broadcast_messages (subject, body, recipients) VALUES (?, ?, ?) RETURNING *', [subject, body, Number(recipients.count || 0)]); }
export async function getBroadcastRecipients() { return (await (await getDatabase()).query("SELECT email FROM users WHERE status = 'active'")).rows.map((row) => row.email); }
export function sanitizeBroadcastRecipients(recipients) { const seen = new Set(); const accepted = []; const invalid = []; for (const value of recipients || []) { const email = String(value || '').trim().toLowerCase(); if (!email) continue; if (!EMAIL_REGEX.test(email)) { invalid.push(email); continue; } if (!seen.has(email)) { seen.add(email); accepted.push(email); } } return { accepted, invalid }; }
export async function getPurchaseGroups() { return (await (await getDatabase()).query('SELECT * FROM purchase_groups ORDER BY createdat DESC')).rows; }
export async function createPurchaseGroup({ title, category, region, supplier = '', closesAt = '', inventory = 0, targetPrice }) { return one(await getDatabase(), "INSERT INTO purchase_groups (title, category, region, supplier, closesat, inventory, targetprice, participants, status) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'planning') RETURNING *", [title, category, region, supplier, closesAt, inventory, Number(targetPrice || 0)]); }
export async function updatePurchaseGroup(groupId, payload) { const db = await getDatabase(); const current = await one(db, 'SELECT * FROM purchase_groups WHERE id = ?', [groupId]); if (!current) { const error = new Error('קבוצת רכישה לא נמצאה'); error.statusCode = 404; throw error; } const next = { title: payload.title ?? current.title, category: payload.category ?? current.category, region: payload.region ?? current.region, supplier: payload.supplier ?? current.supplier, closesAt: payload.closesAt ?? current.closesAt, inventory: payload.inventory ?? current.inventory, targetPrice: payload.targetPrice ?? current.targetPrice, participants: payload.participants ?? current.participants, status: payload.status ?? current.status }; return one(db, 'UPDATE purchase_groups SET title = ?, category = ?, region = ?, supplier = ?, closesat = ?, inventory = ?, targetprice = ?, participants = ?, status = ? WHERE id = ? RETURNING *', [next.title, next.category, next.region, next.supplier, next.closesAt, Number(next.inventory), Number(next.targetPrice), Number(next.participants), next.status, groupId]); }
export async function getCommunityPosts() { return (await (await getDatabase()).query("SELECT * FROM community_posts WHERE status != 'hidden' ORDER BY createdat DESC")).rows; }
export async function createCommunityPost({ author, text }) { return one(await getDatabase(), "INSERT INTO community_posts (author, text, status) VALUES (?, ?, 'visible') RETURNING *", [author, text]); }
export async function updateCommunityPostStatus(postId, status) { return one(await getDatabase(), 'UPDATE community_posts SET status = ? WHERE id = ? RETURNING *', [status, postId]); }
