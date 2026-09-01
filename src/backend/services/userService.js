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

// Generic offset-based pagination shared by every admin list (users, purchase groups,
// forum queue, ...). `where`/`select`/`orderBy` are raw SQL fragments; `from` may include JOINs.
async function paginate(db, { select = '*', from, where = '', params = [], orderBy = 'id', limit, offset = 0, maxLimit = 200 }) {
  const whereClause = where ? `WHERE ${where}` : '';
  const totalRow = await one(db, `SELECT COUNT(*) AS total FROM ${from} ${whereClause}`, params);
  const safeLimit = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Math.min(Number(limit), maxLimit) : null;
  const limitClause = safeLimit ? 'LIMIT ? OFFSET ?' : '';
  const queryParams = safeLimit ? [...params, safeLimit, Math.max(Number(offset) || 0, 0)] : params;
  const { rows } = await db.query(`SELECT ${select} FROM ${from} ${whereClause} ORDER BY ${orderBy} ${limitClause}`, queryParams);
  return { rows, total: Number(totalRow.total || 0) };
}

function saveBase64Image(imageBase64, prefix) {
  const matches = String(imageBase64 || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!matches) return null;
  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const fileName = `${prefix}-${Date.now()}.${matches[1].split('/')[1].replace('jpeg', 'jpg')}`;
  fs.writeFileSync(path.join(uploadsDir, fileName), Buffer.from(matches[2], 'base64'));
  return `/uploads/${fileName}`;
}

function toTimestampOrNull(value) {
  return value ? value : null;
}

const VOTING_ROUND_STATUSES = new Set(['draft', 'active', 'closed', 'canceled', 'archived']);
const VOTING_CANDIDATE_STATUSES = new Set(['active', 'canceled']);

function normalizeVotingRoundStatus(status) {
  const value = String(status || '').trim().toLowerCase();
  if (value === 'open') return 'active';
  if (VOTING_ROUND_STATUSES.has(value)) return value;
  return 'draft';
}

function formatTargetMonth(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function defaultVotingEndDate(targetMonth = formatTargetMonth()) {
  const [year, month] = String(targetMonth || '').split('-').map(Number);
  const safeYear = Number.isInteger(year) ? year : new Date().getFullYear();
  const safeMonthIndex = Number.isInteger(month) ? month - 1 : new Date().getMonth();
  return new Date(safeYear, safeMonthIndex, 25, 23, 59, 59).toISOString();
}

async function finalizeVotingRound(db, roundId) {
  const winner = await one(db, `
    SELECT vc.optionid, COUNT(vv.optionid)::int AS votes
    FROM voting_candidates vc
    LEFT JOIN voting_votes vv ON vv.roundid = vc.roundid AND vv.optionid = vc.optionid
    WHERE vc.roundid = ? AND vc.status = 'active'
    GROUP BY vc.id, vc.optionid
    ORDER BY COUNT(vv.optionid) DESC, vc.id ASC
    LIMIT 1
  `, [Number(roundId)]);
  return one(db, "UPDATE voting_rounds SET status = 'closed', finalizedat = CURRENT_TIMESTAMP, winningoptionid = ? WHERE id = ? RETURNING *", [winner?.optionId || '', Number(roundId)]);
}

async function finalizeExpiredVotingRounds(db) {
  const { rows } = await db.query("SELECT id FROM voting_rounds WHERE status = 'active' AND endsat <= CURRENT_TIMESTAMP");
  for (const round of rows) {
    await finalizeVotingRound(db, round.id);
  }
  await db.query("UPDATE voting_rounds SET status = 'archived' WHERE status IN ('closed', 'canceled') AND COALESCE(finalizedat, endsat, createdat) < CURRENT_TIMESTAMP - INTERVAL '30 days'");
}

async function reconcileActiveVotingRounds(db) {
  const { rows } = await db.query("SELECT id FROM voting_rounds WHERE status = 'active' AND endsat > CURRENT_TIMESTAMP ORDER BY id DESC");
  const [currentRound, ...extraRounds] = rows;
  for (const round of extraRounds) {
    await finalizeVotingRound(db, round.id);
  }
  return currentRound?.id || null;
}

async function nextCardNumber(db) {
  for (let suffix = 1; suffix <= 9999; suffix += 1) {
    const cardNumber = `4291 0000 0000 ${String(suffix).padStart(4, '0')}`;
    const used = await one(db, 'SELECT 1 FROM card_orders WHERE cardnumber = ? UNION SELECT 1 FROM users WHERE cardnumber = ?', [cardNumber, cardNumber]);
    if (!used) return cardNumber;
  }
  throw new Error('לא ניתן להנפיק מספר כרטיס חדש');
}

export async function getAllUsers({ limit, offset = 0, search = '' } = {}) {
  const db = await getDatabase();
  const safeSearch = String(search || '').trim();
  const where = safeSearch ? 'name ILIKE ? OR email ILIKE ? OR cardnumber ILIKE ?' : '';
  const params = safeSearch ? [`%${safeSearch}%`, `%${safeSearch}%`, `%${safeSearch}%`] : [];
  const { rows, total } = await paginate(db, { from: 'users', where, params, orderBy: 'id', limit, offset, maxLimit: 200 });
  return { rows: rows.map(sanitizeUser), total };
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

export async function getAuditLogs({ limit = 50, beforeId } = {}) {
  const db = await getDatabase();
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 300);
  const safeBeforeId = Number(beforeId);
  const cursorClause = Number.isInteger(safeBeforeId) && safeBeforeId > 0 ? 'WHERE id < ?' : '';
  const params = cursorClause ? [safeBeforeId, safeLimit] : [safeLimit];
  const { rows } = await db.query(`SELECT * FROM audit_logs ${cursorClause} ORDER BY id DESC LIMIT ?`, params);
  const logs = rows.map((row) => ({ ...row, details: (() => { try { return row.details ? JSON.parse(row.details) : {}; } catch { return {}; } })() }));
  return { logs, nextCursor: logs.length === safeLimit ? logs[logs.length - 1].id : null };
}

export async function findUserByEmail(email) {
  const db = await getDatabase();
  return mapUser(await one(db, 'SELECT * FROM users WHERE email = ?', [email]));
}

export async function getUserProfile(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  return sanitizeUser(await findUserByEmail(normalizedEmail));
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
  if (row) {
    if (row.status !== 'active') {
      const error = new Error('החשבון חסום, פנה/י למנהל המערכת');
      error.statusCode = 403;
      throw error;
    }
    return mapUser(row);
  }
  const order = await one(db, "SELECT card_orders.*, users.id AS userid FROM card_orders JOIN users ON users.email = card_orders.holderemail WHERE card_orders.paymentstatus = 'paid' AND regexp_replace(card_orders.cardnumber, '[ -]', '', 'g') = ? ORDER BY card_orders.id DESC", [normalizedCardNumber]);
  if (order) {
    const orderUser = await one(db, 'SELECT * FROM users WHERE id = ?', [order.userId]);
    if (orderUser.status !== 'active') {
      const error = new Error('החשבון חסום, פנה/י למנהל המערכת');
      error.statusCode = 403;
      throw error;
    }
    return { ...mapUser(orderUser), cardNumber: order.cardNumber, cardName: order.holderCardName };
  }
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
  const [votes, banners, volume, categories, regions, businesses, posts, groups, surveys, votingState] = await Promise.all([
    db.query(`
      SELECT vv.optionid, vc.name AS candidatename, COUNT(*) AS count
      FROM voting_votes vv
      JOIN voting_rounds vr ON vr.id = vv.roundid
      LEFT JOIN voting_candidates vc ON vc.roundid = vv.roundid AND vc.optionid = vv.optionid
      WHERE vr.status = 'active'
      GROUP BY vv.optionid, vc.name
      ORDER BY COUNT(*) DESC
    `), db.query('SELECT * FROM banners ORDER BY id DESC'), db.query('SELECT COALESCE(SUM(amount), 0) AS total FROM transactions'), db.query('SELECT category AS label, SUM(amount) AS total FROM transactions GROUP BY category ORDER BY total DESC'), db.query('SELECT region AS label, SUM(amount) AS total FROM transactions GROUP BY region ORDER BY total DESC'), db.query('SELECT businessname AS label, SUM(amount) AS total FROM transactions GROUP BY businessname ORDER BY total DESC LIMIT 5'), db.query('SELECT * FROM community_posts ORDER BY createdat DESC LIMIT 20'), db.query('SELECT * FROM purchase_groups ORDER BY createdat DESC'), db.query('SELECT s.id, s.title, s.status, a.label, a.count FROM surveys s LEFT JOIN survey_answers a ON a.surveyid = s.id ORDER BY s.id DESC, a.count DESC'), getVotingState(),
  ]);
  const groupedSurveys = Object.values(surveys.rows.reduce((all, row) => { if (!all[row.id]) all[row.id] = { id: row.id, title: row.title, status: row.status, answers: [] }; if (row.label) all[row.id].answers.push({ label: row.label, count: row.count }); return all; }, {}));
  return { kpis: { totalUsers: Number(userStats.totalUsers || 0), activeUsers: Number(userStats.activeUsers || 0), issuedCards: Number(userStats.totalUsers || 0), activeCards: Number(userStats.activeUsers || 0), totalVolume: Number(volume.rows[0].total || 0), totalBalance: Number(userStats.totalbalance || 0) }, votes: votes.rows, votingOpen: Boolean(votingState.votingOpen), banners: banners.rows, charts: { categories: categories.rows, regions: regions.rows, businesses: businesses.rows }, posts: posts.rows, purchaseGroups: groups.rows, surveys: groupedSurveys };
}

export async function getBroadcastsAdmin({ limit, offset = 0 } = {}) {
  const db = await getDatabase();
  const { rows, total } = await paginate(db, { from: 'broadcast_messages', orderBy: 'createdat DESC', limit, offset, maxLimit: 100 });
  return { broadcasts: rows, total };
}

async function ensureOpenVotingRound(db) {
  const openRound = await one(db, "SELECT id FROM voting_rounds WHERE status = 'active' AND endsat > CURRENT_TIMESTAMP ORDER BY id DESC LIMIT 1");
  if (openRound) return openRound.id;

  const reopenCandidate = await one(db, "SELECT id FROM voting_rounds WHERE status = 'draft' AND startsat <= CURRENT_TIMESTAMP AND endsat > CURRENT_TIMESTAMP ORDER BY id DESC LIMIT 1");
  if (reopenCandidate) {
    await db.query("UPDATE voting_rounds SET status = 'active' WHERE id = ?", [reopenCandidate.id]);
    return reopenCandidate.id;
  }

  // Every existing round expired (or none exist) - start a fresh round for the current month.
  const latestRound = await one(db, 'SELECT id FROM voting_rounds ORDER BY id DESC LIMIT 1');
  const now = new Date();
  const targetMonth = formatTargetMonth(now);
  const created = await one(db, "INSERT INTO voting_rounds (title, targetmonth, startsat, endsat, status) VALUES (?, ?, CURRENT_TIMESTAMP, ?, 'active') RETURNING id", ['הצבעת מוצר לחודש הבא', targetMonth, defaultVotingEndDate(targetMonth)]);
  const sourceCandidates = latestRound
    ? (await db.query('SELECT optionid, name, imagelink, currentprice FROM voting_candidates WHERE roundid = ? ORDER BY id ASC', [latestRound.id])).rows
    : [];
  const candidateSeeds = sourceCandidates.length
    ? sourceCandidates.map((c) => [c.optionId, c.name, c.imageLink, c.currentprice])
    : [
        ['stroller', 'עגלת תינוקות פרימיום', '', '₪890 במקום ₪1,450'],
        ['freezer', 'מקפיא 5 מגירות', '', '₪1,290 במקום ₪1,890'],
        ['oven', 'תנור אפייה משולב', '', '₪2,190 במקום ₪2,990'],
      ];
  for (const [optionId, name, imageLink, currentPrice] of candidateSeeds) {
    await db.query('INSERT INTO voting_candidates (roundid, optionid, name, imagelink, currentprice) VALUES (?, ?, ?, ?, ?)', [created.id, optionId, name, imageLink, currentPrice]);
  }
  return created.id;
}

export async function setVotingWindow(isOpen) {
  const db = await getDatabase();
  await db.query('INSERT INTO admin_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', ['votingOpen', isOpen ? '1' : '0']);
  if (isOpen) {
    await ensureOpenVotingRound(db);
  }
  return { votingOpen: isOpen };
}
export async function getBanners() { return (await (await getDatabase()).query('SELECT * FROM banners ORDER BY id DESC')).rows; }
export async function createBanner({ title, placement, imagePath = '', imageBase64 = '' }) { const db = await getDatabase(); let resolvedImagePath = imagePath; if (imageBase64) { const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads'); fs.mkdirSync(uploadsDir, { recursive: true }); const matches = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/); if (matches) { const fileName = `banner-${Date.now()}.${matches[1].split('/')[1].replace('jpeg', 'jpg')}`; fs.writeFileSync(path.join(uploadsDir, fileName), Buffer.from(matches[2], 'base64')); resolvedImagePath = `/uploads/${fileName}`; } } return one(db, 'INSERT INTO banners (title, placement, imagepath, status) VALUES (?, ?, ?, ?) RETURNING *', [title, placement, resolvedImagePath, 'draft']); }
export async function updateBannerStatus(bannerId, status) { return one(await getDatabase(), 'UPDATE banners SET status = ? WHERE id = ? RETURNING *', [status, bannerId]); }
export async function createBroadcast({ subject, body }) { const db = await getDatabase(); const recipients = await one(db, "SELECT COUNT(*) AS count FROM users WHERE status = 'active'"); return one(db, 'INSERT INTO broadcast_messages (subject, body, recipients) VALUES (?, ?, ?) RETURNING *', [subject, body, Number(recipients.count || 0)]); }
export async function getBroadcastRecipients() { return (await (await getDatabase()).query("SELECT email FROM users WHERE status = 'active'")).rows.map((row) => row.email); }
export function sanitizeBroadcastRecipients(recipients) { const seen = new Set(); const accepted = []; const invalid = []; for (const value of recipients || []) { const email = String(value || '').trim().toLowerCase(); if (!email) continue; if (!EMAIL_REGEX.test(email)) { invalid.push(email); continue; } if (!seen.has(email)) { seen.add(email); accepted.push(email); } } return { accepted, invalid }; }
function normalizePurchaseGroupRow(row = {}) {
  if (!row) return row;
  const converted = {
    ...row,
    id: row.id,
    name: row.name || row.title || 'מוצר',
    title: row.title || row.name || 'מוצר',
    category: row.category || '',
    region: row.region || '',
    supplier: row.supplier || '',
    productCode: row.productCode ?? row.product_code ?? '',
    imageUrl: row.imageUrl || row.image_url || '',
    price: Number(row.price ?? row.targetPrice ?? row.targetprice ?? 0),
    targetPrice: Number(row.targetPrice ?? row.target_price ?? row.targetprice ?? row.price ?? 0),
    quantityMax: Number(row.quantityMax ?? row.quantity_max ?? row.inventory ?? row.maxQuantity ?? 0),
    quantitySold: Number(row.quantitySold ?? row.quantity_sold ?? row.currentQuantity ?? row.currentquantity ?? 0),
    openDate: row.openDate ?? row.open_date ?? row.opensAt ?? row.opensat ?? null,
    closeDate: row.closeDate ?? row.close_date ?? row.closesAt ?? row.closesat ?? null,
    status: row.status || 'draft',
    createdAt: row.createdAt ?? row.created_at ?? row.createdat ?? null,
    updatedAt: row.updatedAt ?? row.updated_at ?? row.updatedat ?? null,
    inventory: Number(row.inventory ?? row.quantityMax ?? row.quantity_max ?? 0),
    targetprice: Number(row.targetprice ?? row.targetPrice ?? row.target_price ?? 0),
    closesAt: row.closesAt ?? row.closeDate ?? row.close_date ?? row.closesat ?? null,
    closesat: row.closesat ?? row.closesAt ?? row.closeDate ?? row.close_date ?? null,
    participants: Number(row.participants ?? 0),
  };
  converted.quantityAvailable = Math.max(Number(converted.quantityMax || 0) - Number(converted.quantitySold || 0), 0);
  return converted;
}

export async function getPurchaseGroups({ status = 'all', limit, offset = 0 } = {}) {
  const db = await getDatabase();
  const safeStatus = String(status || 'all').trim();
  const where = safeStatus === 'closed'
    ? "status IN ('closed', 'sold_out')"
    : ['active', 'draft', 'archived'].includes(safeStatus)
      ? 'status = ?'
      : '';
  const params = where && safeStatus !== 'closed' ? [safeStatus] : [];
  const { rows, total } = await paginate(db, {
    from: 'purchase_groups',
    where,
    params,
    orderBy: 'COALESCE(close_date, open_date, created_at, createdat) DESC NULLS LAST',
    limit,
    offset,
    maxLimit: 100,
  });
  return { groups: rows.map(normalizePurchaseGroupRow), total };
}

async function syncLegacyPurchaseGroupFields(db, groupId, source) {
  if (!groupId) return;
  const next = normalizePurchaseGroupRow(source);
  await db.query(`
    UPDATE purchase_groups
    SET title = ?,
        name = ?,
        region = ?,
        closesat = ?,
        inventory = ?,
        targetprice = ?,
        participants = ?,
        status = ?,
        updated_at = CURRENT_TIMESTAMP,
        updatedat = CURRENT_TIMESTAMP
    WHERE id = ?
  `, [
    String(next.title || '').trim(),
    String(next.name || next.title || '').trim(),
    String(next.region || '').trim(),
    next.closesAt ?? next.closesat ?? '',
    Number(next.quantityMax ?? next.inventory ?? 0),
    Number(next.targetPrice ?? next.targetprice ?? 0),
    Number(next.participants ?? 0),
    String(next.status || 'draft'),
    Number(groupId),
  ]);
}

export async function createPurchaseGroup({ title, category, region, supplier = '', closesAt = '', inventory = 0, targetPrice, name, price, quantityMax, openDate, closeDate, imageUrl, imageBase64 = '', productCode, status = 'active', description = '' }) {
  const db = await getDatabase();
  const safeTitle = String(title || name || 'מוצר').trim();
  const safeCategory = String(category || '').trim();
  const safeRegion = String(region || '').trim();
  const normalizedStatus = ['draft', 'active', 'sold_out', 'closed'].includes(String(status || 'active')) ? String(status || 'active') : 'active';
  const resolvedImageUrl = saveBase64Image(imageBase64, 'purchase-group') || String(imageUrl || '').trim();
  const nextGroup = {
    name: safeTitle,
    title: safeTitle,
    description: String(description || '').trim(),
    category: safeCategory,
    region: safeRegion,
    supplier: String(supplier || '').trim(),
    price: Number(price ?? targetPrice ?? 0),
    targetPrice: Number(targetPrice ?? price ?? 0),
    quantityMax: Number(quantityMax ?? inventory ?? 0),
    inventory: Number(quantityMax ?? inventory ?? 0),
    closeDate: closeDate ?? closesAt ?? null,
    closesAt: closeDate ?? closesAt ?? null,
    status: normalizedStatus,
    imageUrl: resolvedImageUrl,
    productCode: String(productCode || '').trim(),
    openDate: openDate ?? new Date().toISOString(),
  };
  const group = await one(
    db,
    `INSERT INTO purchase_groups (title, name, description, region, category, supplier, closesat, inventory, targetprice, participants, status, createdat, updatedat, product_code, image_url, price, target_price, quantity_max, quantity_sold, open_date, close_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     RETURNING *`,
    [
      nextGroup.title,
      nextGroup.name,
      nextGroup.description,
      nextGroup.region || 'כל הארץ',
      nextGroup.category,
      nextGroup.supplier,
      nextGroup.closeDate ?? nextGroup.closesAt ?? '',
      Number(nextGroup.quantityMax || nextGroup.inventory || 0),
      Number(nextGroup.targetPrice || nextGroup.price || 0),
      nextGroup.status || 'draft',
      nextGroup.productCode || null,
      nextGroup.imageUrl || '',
      Number(nextGroup.price || 0),
      Number(nextGroup.targetPrice || 0),
      Number(nextGroup.quantityMax || nextGroup.inventory || 0),
      nextGroup.openDate,
      toTimestampOrNull(nextGroup.closeDate),
    ]
  );
  const normalized = normalizePurchaseGroupRow(group);
  await syncLegacyPurchaseGroupFields(db, normalized.id, normalized);
  return normalized;
}

export async function updatePurchaseGroup(groupId, payload) {
  const db = await getDatabase();
  const current = await one(db, 'SELECT * FROM purchase_groups WHERE id = ?', [groupId]);
  if (!current) {
    const error = new Error('קבוצת רכישה לא נמצאה');
    error.statusCode = 404;
    throw error;
  }
  const allowedStatuses = ['draft', 'active', 'sold_out', 'closed', 'archived'];
  const next = {
    name: payload.name ?? payload.title ?? current.name ?? current.title ?? 'מוצר',
    title: payload.title ?? payload.name ?? current.title ?? current.name ?? 'מוצר',
    description: payload.description ?? current.description ?? '',
    category: payload.category ?? current.category,
    region: payload.region ?? current.region ?? '',
    supplier: payload.supplier ?? current.supplier ?? '',
    price: payload.price ?? payload.targetPrice ?? current.price ?? current.targetprice ?? 0,
    targetPrice: payload.targetPrice ?? payload.price ?? current.target_price ?? current.targetprice ?? current.price ?? 0,
    quantityMax: payload.quantityMax ?? payload.inventory ?? current.quantity_max ?? current.inventory ?? 0,
    inventory: payload.inventory ?? payload.quantityMax ?? current.inventory ?? current.quantity_max ?? 0,
    closeDate: payload.closeDate ?? payload.closesAt ?? current.close_date ?? current.closesat ?? null,
    closesAt: payload.closesAt ?? payload.closeDate ?? current.closesat ?? current.close_date ?? null,
    status: allowedStatuses.includes(String(payload.status)) ? String(payload.status) : (current.status ?? 'draft'),
    imageUrl: saveBase64Image(payload.imageBase64, 'purchase-group') || payload.imageUrl || current.image_url || '',
    productCode: payload.productCode ?? current.product_code ?? '',
    openDate: payload.openDate ?? current.open_date ?? current.opensat ?? null,
    participants: payload.participants ?? current.participants ?? 0,
  };
  const updated = await one(db, `
    UPDATE purchase_groups
    SET title = ?,
        name = ?,
        description = ?,
        region = ?,
        category = ?,
        supplier = ?,
        closesat = ?,
        inventory = ?,
        targetprice = ?,
        participants = ?,
        status = ?,
        product_code = ?,
        image_url = ?,
        price = ?,
        target_price = ?,
        quantity_max = ?,
        open_date = ?,
        close_date = ?,
        updated_at = CURRENT_TIMESTAMP,
        updatedat = CURRENT_TIMESTAMP
    WHERE id = ?
    RETURNING *
  `, [
    String(next.title || '').trim(),
    String(next.name || '').trim(),
    String(next.description || '').trim(),
    String(next.region || 'כל הארץ').trim(),
    String(next.category || '').trim(),
    String(next.supplier || '').trim(),
    next.closesAt ?? next.closeDate ?? '',
    Number(next.quantityMax || next.inventory || 0),
    Number(next.targetPrice || next.price || 0),
    Number(next.participants ?? 0),
    String(next.status || 'draft'),
    String(next.productCode || '').trim() || null,
    String(next.imageUrl || '').trim(),
    Number(next.price || 0),
    Number(next.targetPrice || 0),
    Number(next.quantityMax || next.inventory || 0),
    toTimestampOrNull(next.openDate),
    toTimestampOrNull(next.closeDate),
    Number(groupId),
  ]);
  const normalized = normalizePurchaseGroupRow(updated);
  await syncLegacyPurchaseGroupFields(db, normalized.id, normalized);
  return normalized;
}

export async function getPurchaseGroupOrders(groupId) {
  const db = await getDatabase();
  const safeGroupId = Number(groupId);
  if (!Number.isInteger(safeGroupId) || safeGroupId <= 0) {
    const error = new Error('קבוצת רכישה לא תקינה');
    error.statusCode = 400;
    throw error;
  }
  const { rows } = await db.query('SELECT * FROM purchase_group_orders WHERE groupid = ? ORDER BY createdat DESC', [safeGroupId]);
  return rows;
}

export async function deletePurchaseGroup(groupId) {
  const db = await getDatabase();
  const safeGroupId = Number(groupId);
  if (!Number.isInteger(safeGroupId) || safeGroupId <= 0) {
    const error = new Error('קבוצת רכישה לא תקינה');
    error.statusCode = 400;
    throw error;
  }
  const current = await one(db, 'SELECT * FROM purchase_groups WHERE id = ?', [safeGroupId]);
  if (!current) {
    const error = new Error('קבוצת רכישה לא נמצאה');
    error.statusCode = 404;
    throw error;
  }
  const countRow = await one(db, 'SELECT COUNT(*)::int AS count FROM purchase_group_orders WHERE groupid = ?', [safeGroupId]);
  if (Number(countRow?.count || 0) > 0) {
    // has registrants/orders: soft delete only, keep for historical audit
    const archived = await one(db, `
      UPDATE purchase_groups SET status = 'archived', updated_at = CURRENT_TIMESTAMP, updatedat = CURRENT_TIMESTAMP WHERE id = ? RETURNING *
    `, [safeGroupId]);
    return { deleted: false, archived: true, group: normalizePurchaseGroupRow(archived) };
  }
  await db.query('DELETE FROM purchase_groups WHERE id = ?', [safeGroupId]);
  return { deleted: true, archived: false, group: null };
}

export async function getCommunityPosts() { return (await (await getDatabase()).query("SELECT * FROM community_posts WHERE status != 'hidden' ORDER BY createdat DESC")).rows; }
export async function createCommunityPost({ author, text }) { return one(await getDatabase(), "INSERT INTO community_posts (author, text, status) VALUES (?, ?, 'visible') RETURNING *", [author, text]); }
export async function updateCommunityPostStatus(postId, status) { return one(await getDatabase(), 'UPDATE community_posts SET status = ? WHERE id = ? RETURNING *', [status, postId]); }

function normalizeKeywords(rawValue) {
  const parts = String(rawValue || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 3);
  return parts;
}

function buildForumDisplayName(firstName, lastName) {
  const safeFirst = String(firstName || '').trim();
  const safeLast = String(lastName || '').trim();
  return safeLast ? `${safeFirst} ${safeLast.charAt(0)}'` : safeFirst;
}

export async function getCommunityAnnouncements() {
  const db = await getDatabase();
  const { rows } = await db.query('SELECT id, bannertext, orderno, createdat FROM community_announcements WHERE isactive = TRUE ORDER BY orderno ASC, id DESC');
  return rows;
}

function normalizeAnnouncementRow(row = {}) {
  return {
    id: row.id,
    bannerText: row.bannerText ?? row.bannertext ?? '',
    orderNo: Number(row.orderNo ?? row.orderno ?? 0),
    isActive: Boolean(row.isActive ?? row.isactive),
    createdAt: row.createdAt ?? row.createdat,
  };
}

export async function getCommunityAnnouncementsAdmin({ limit, offset = 0 } = {}) {
  const db = await getDatabase();
  const { rows, total } = await paginate(db, { from: 'community_announcements', orderBy: 'orderno ASC, id DESC', limit, offset, maxLimit: 100 });
  return { announcements: rows.map(normalizeAnnouncementRow), total };
}

export async function createCommunityAnnouncement({ bannerText, orderNo = 0, isActive = true }) {
  const db = await getDatabase();
  const safeText = String(bannerText || '').trim();
  if (!safeText) {
    const error = new Error('יש להזין טקסט להודעה');
    error.statusCode = 400;
    throw error;
  }
  const announcement = await one(db, `
    INSERT INTO community_announcements (bannertext, orderno, isactive)
    VALUES (?, ?, ?)
    RETURNING *
  `, [safeText, Number(orderNo || 0), Boolean(isActive)]);
  return normalizeAnnouncementRow(announcement);
}

export async function updateCommunityAnnouncement(announcementId, payload = {}) {
  const db = await getDatabase();
  const current = await one(db, 'SELECT * FROM community_announcements WHERE id = ?', [announcementId]);
  if (!current) {
    const error = new Error('הודעה לא נמצאה');
    error.statusCode = 404;
    throw error;
  }
  const next = {
    bannerText: payload.bannerText ?? current.bannerText ?? current.bannertext,
    orderNo: payload.orderNo ?? current.orderNo ?? current.orderno,
    isActive: payload.isActive ?? current.isActive ?? current.isactive,
  };
  const updated = await one(db, `
    UPDATE community_announcements
    SET bannertext = ?, orderno = ?, isactive = ?
    WHERE id = ?
    RETURNING *
  `, [String(next.bannerText || '').trim(), Number(next.orderNo || 0), Boolean(next.isActive), Number(announcementId)]);
  return normalizeAnnouncementRow(updated);
}

export async function deleteCommunityAnnouncement(announcementId) {
  const db = await getDatabase();
  const removed = await one(db, 'DELETE FROM community_announcements WHERE id = ? RETURNING id', [Number(announcementId)]);
  if (!removed) {
    const error = new Error('הודעה לא נמצאה');
    error.statusCode = 404;
    throw error;
  }
  return { deleted: true, id: removed.id };
}

export async function getForumCategories() {
  const db = await getDatabase();
  const { rows } = await db.query('SELECT id, name FROM forum_categories WHERE isactive = TRUE ORDER BY name ASC');
  return rows;
}

export async function getForumThreads({ query = '', categoryId = '' } = {}) {
  const db = await getDatabase();
  const safeQuery = String(query || '').trim().toLowerCase();
  const safeCategory = Number(categoryId);
  const filters = ["t.status = 'approved'", 't.isapproved = TRUE'];
  const params = [];
  if (Number.isInteger(safeCategory) && safeCategory > 0) {
    params.push(safeCategory);
    filters.push(`t.categoryid = $${params.length}`);
  }
  if (safeQuery) {
    params.push(`%${safeQuery}%`);
    params.push(`%${safeQuery}%`);
    params.push(`%${safeQuery}%`);
    filters.push(`(LOWER(t.title) LIKE $${params.length - 2} OR LOWER(c.name) LIKE $${params.length - 1} OR LOWER(t.searchvector) LIKE $${params.length})`);
  }
  const sql = `
    SELECT t.id,
           t.title,
           t.text,
           t.keywords,
           t.createdat,
           t.authorname,
           c.name AS category,
           COUNT(r.id) AS replycount
    FROM forum_threads t
    LEFT JOIN forum_categories c ON c.id = t.categoryid
    LEFT JOIN forum_replies r ON r.threadid = t.id
    WHERE ${filters.join(' AND ')}
    GROUP BY t.id, c.name
    ORDER BY t.createdat DESC
  `;
  const { rows } = await db.query(sql, params);
  return rows.map((row) => ({
    ...row,
    keywords: normalizeKeywords(row.keywords),
    replyCount: Number(row.replyCount || 0),
  }));
}

export async function getForumThread(threadId) {
  const db = await getDatabase();
  const thread = await one(db, `
    SELECT t.id, t.title, t.text, t.keywords, t.createdat, t.authorname, c.name AS category
    FROM forum_threads t
    LEFT JOIN forum_categories c ON c.id = t.categoryid
    WHERE t.id = ? AND t.status = 'approved' AND t.isapproved = TRUE
  `, [Number(threadId)]);
  if (!thread) {
    const error = new Error('אשכול לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  const replies = (await db.query('SELECT id, text, authorname, createdat FROM forum_replies WHERE threadid = ? ORDER BY createdat ASC', [Number(threadId)])).rows;
  return {
    thread: {
      ...thread,
      keywords: normalizeKeywords(thread.keywords),
    },
    replies,
  };
}

export async function createForumThread({ title, text, categoryId, keywords, userEmail }) {
  const db = await getDatabase();
  const safeTitle = String(title || '').trim();
  const safeText = String(text || '').trim();
  const safeCategoryId = Number(categoryId);
  const keywordList = Array.isArray(keywords) ? keywords.slice(0, 3).map((value) => String(value || '').trim()).filter(Boolean) : normalizeKeywords(keywords);
  if (!safeTitle || !safeText || !Number.isInteger(safeCategoryId) || safeCategoryId <= 0) {
    const error = new Error('יש למלא כותרת, קטגוריה ותוכן אשכול');
    error.statusCode = 400;
    throw error;
  }
  const user = await findUserByEmail(String(userEmail || '').trim().toLowerCase());
  if (!user) {
    const error = new Error('יש להתחבר כדי לפתוח אשכול');
    error.statusCode = 401;
    throw error;
  }
  const blocked = await getForumActiveBlockByUserId(user.id);
  if (blocked) {
    const error = new Error('החשבון חסום מכתיבה בפורום');
    error.statusCode = 403;
    throw error;
  }
  const authorName = buildForumDisplayName(user.name.split(' ')[0], user.name.split(' ').slice(1).join(' '));
  const searchVector = `${safeTitle} ${safeText} ${keywordList.join(' ')}`.toLowerCase();
  const thread = await one(db, `
    INSERT INTO forum_threads (title, text, categoryid, authorid, authorname, keywords, searchvector, status, isapproved)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', FALSE)
    RETURNING *
  `, [safeTitle, safeText, safeCategoryId, user.id, authorName, keywordList.join(','), searchVector]);
  return thread;
}

export async function createForumReply({ threadId, text, userEmail }) {
  const db = await getDatabase();
  const safeThreadId = Number(threadId);
  const safeText = String(text || '').trim();
  if (!Number.isInteger(safeThreadId) || safeThreadId <= 0 || !safeText) {
    const error = new Error('יש למלא תגובה תקינה');
    error.statusCode = 400;
    throw error;
  }
  const thread = await one(db, "SELECT id FROM forum_threads WHERE id = ? AND status = 'approved'", [safeThreadId]);
  if (!thread) {
    const error = new Error('אשכול לא זמין לתגובה');
    error.statusCode = 404;
    throw error;
  }
  const user = await findUserByEmail(String(userEmail || '').trim().toLowerCase());
  if (!user) {
    const error = new Error('יש להתחבר כדי להגיב בפורום');
    error.statusCode = 401;
    throw error;
  }
  const blocked = await getForumActiveBlockByUserId(user.id);
  if (blocked) {
    const error = new Error('החשבון חסום מכתיבה בפורום');
    error.statusCode = 403;
    throw error;
  }
  const authorName = buildForumDisplayName(user.name.split(' ')[0], user.name.split(' ').slice(1).join(' '));
  return one(db, 'INSERT INTO forum_replies (threadid, authorid, authorname, text) VALUES (?, ?, ?, ?) RETURNING *', [safeThreadId, user.id, authorName, safeText]);
}

export async function getForumActiveBlockByUserId(userId) {
  const db = await getDatabase();
  const { rows } = await db.query(`
    SELECT *
    FROM forum_blocks
    WHERE userid = $1
      AND cancelledat IS NULL
      AND (blocktype = 'permanent' OR endsat IS NULL OR endsat > CURRENT_TIMESTAMP)
    ORDER BY createdat DESC
    LIMIT 1
  `, [Number(userId)]);
  return rows[0] || null;
}

export async function getForumActiveBlockByEmail(userEmail) {
  const user = await findUserByEmail(String(userEmail || '').trim().toLowerCase());
  if (!user) {
    return null;
  }
  return getForumActiveBlockByUserId(user.id);
}

export async function getCommunityContent() {
  const db = await getDatabase();
  const content = (await db.query('SELECT * FROM community_content_items WHERE isactive = TRUE ORDER BY orderno ASC, publishedat DESC')).rows;
  const archive = (await db.query(`
    SELECT id, title, name, image_url, target_price, close_date
    FROM purchase_groups
    WHERE status = 'closed' OR status = 'sold_out'
    ORDER BY close_date DESC NULLS LAST, id DESC
  `)).rows;
  return { content, archive };
}

export async function getOpenGroupProducts() {
  const db = await getDatabase();
  const { rows } = await db.query(`
    SELECT * FROM purchase_groups
    WHERE status IN ('open', 'active')
    ORDER BY COALESCE(close_date, NULLIF(closesat, '')::timestamptz) ASC NULLS LAST, id DESC
  `);
  return rows.map(normalizePurchaseGroupRow).map((group) => ({
    id: group.id,
    name: group.name,
    imageLink: group.imageUrl,
    targetPrice: group.targetPrice,
    maxQuantity: group.quantityMax,
    currentQuantity: group.quantitySold,
    quantityAvailable: group.quantityAvailable,
    opensAt: group.openDate,
    closesAt: group.closeDate,
    status: group.status,
    groupId: group.id,
    groupTitle: group.title,
    groupStatus: group.status,
  }));
}

export async function getCommunityOpenGroups() {
  const db = await getDatabase();
  const { rows } = await db.query(`
    SELECT * FROM purchase_groups
    WHERE status IN ('open', 'active')
    ORDER BY COALESCE(created_at, createdat) DESC
  `);
  return rows.map(normalizePurchaseGroupRow);
}

export async function getPurchaseProductForCheckout(productId) {
  const db = await getDatabase();
  const safeGroupId = Number(productId);
  if (!Number.isInteger(safeGroupId) || safeGroupId <= 0) {
    const error = new Error('מוצר רכישה לא תקין');
    error.statusCode = 400;
    throw error;
  }
  const row = await one(db, 'SELECT * FROM purchase_groups WHERE id = ?', [safeGroupId]);
  const group = row ? normalizePurchaseGroupRow(row) : null;
  if (!group || !['open', 'active'].includes(String(group.status || ''))) {
    const error = new Error('המוצר אינו זמין לרכישה');
    error.statusCode = 400;
    throw error;
  }
  if (group.quantityMax > 0 && group.quantityAvailable <= 0) {
    const error = new Error('אזל המלאי, המוצר אינו זמין לרכישה');
    error.statusCode = 409;
    throw error;
  }
  return group;
}

export async function createPurchaseGroupOrder({
  productId,
  userEmail,
  buyerName,
  buyerPhone,
  buyerEmail,
  paymentReference,
  paymentStatus = 'paid',
  gatewayProvider = 'demo',
  gatewayTransactionId = '',
  cardLast4 = '',
  cardHolderName = '',
  cardExpMonth = '',
  cardExpYear = '',
}) {
  const db = await getDatabase();
  const safeUserEmail = String(userEmail || '').trim().toLowerCase();
  const safeBuyerName = String(buyerName || '').trim();
  const safeBuyerPhone = String(buyerPhone || '').trim();
  const safeBuyerEmail = String(buyerEmail || '').trim().toLowerCase();
  if (!safeUserEmail || !safeBuyerName || !safeBuyerPhone || !safeBuyerEmail) {
    const error = new Error('פרטי רכישה חסרים');
    error.statusCode = 400;
    throw error;
  }
  const user = await findUserByEmail(safeUserEmail);
  if (!user) {
    const error = new Error('יש להתחבר כדי לבצע רכישה');
    error.statusCode = 401;
    throw error;
  }
  const product = await getPurchaseProductForCheckout(productId);
  const requestedQuantity = 1;

  await db.query('BEGIN');
  try {
    const lockedRow = await one(db, 'SELECT * FROM purchase_groups WHERE id = ? FOR UPDATE', [Number(product.id)]);
    const lockedGroup = normalizePurchaseGroupRow(lockedRow);
    if (!['open', 'active'].includes(String(lockedGroup.status || ''))) {
      throw Object.assign(new Error('המוצר אינו זמין לרכישה'), { statusCode: 400 });
    }
    const lockedMax = lockedGroup.quantityMax;
    const lockedSold = lockedGroup.quantitySold;
    const lockedAvailable = lockedMax > 0 ? Math.max(lockedMax - lockedSold, 0) : Infinity;
    if (lockedMax > 0 && lockedAvailable < requestedQuantity) {
      throw Object.assign(new Error('אזל המלאי, המוצר אינו זמין לרכישה'), { statusCode: 409 });
    }
    const nextSold = lockedSold + requestedQuantity;
    const nextStatus = lockedMax > 0 && nextSold >= lockedMax ? 'sold_out' : lockedGroup.status || 'active';
    await db.query('UPDATE purchase_groups SET quantity_sold = ?, status = ?, updated_at = CURRENT_TIMESTAMP, updatedat = CURRENT_TIMESTAMP WHERE id = ?', [nextSold, nextStatus, Number(product.id)]);
    const order = await one(db, `
      INSERT INTO purchase_group_orders (groupid, useremail, buyername, buyerphone, buyeremail, cardlast4, cardholdername, cardexpmonth, cardexpyear, gatewayprovider, gatewaytransactionid, paymentreference, paymentstatus, amount)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING *
    `, [
      Number(product.id),
      safeUserEmail,
      safeBuyerName,
      safeBuyerPhone,
      safeBuyerEmail,
      String(cardLast4 || ''),
      String(cardHolderName || ''),
      String(cardExpMonth || ''),
      String(cardExpYear || ''),
      String(gatewayProvider || 'demo'),
      String(gatewayTransactionId || ''),
      String(paymentReference || `demo-${Date.now()}`),
      String(paymentStatus || 'paid'),
      Number(product.targetPrice || 0),
    ]);
    await db.query('COMMIT');
    return { order, product };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}


export async function getCurrentVotingRound() {
  const db = await getDatabase();
  await finalizeExpiredVotingRounds(db);
  const currentRoundId = await reconcileActiveVotingRounds(db);
  let round = currentRoundId ? await one(db, 'SELECT * FROM voting_rounds WHERE id = ?', [currentRoundId]) : null;
  if (!round) {
    round = await one(db, "SELECT * FROM voting_rounds WHERE status = 'closed' ORDER BY id DESC LIMIT 1");
  }
  if (!round) {
    return { round: null, candidates: [], totals: [], selectedOptionId: null };
  }
  const candidates = (await db.query("SELECT optionid, name, imagelink, currentprice, status FROM voting_candidates WHERE roundid = ? ORDER BY id ASC", [round.id])).rows;
  const totals = (await db.query(`
    SELECT vv.optionid, COUNT(*) AS count
    FROM voting_votes vv
    JOIN voting_candidates vc ON vc.roundid = vv.roundid AND vc.optionid = vv.optionid
    WHERE vv.roundid = ? AND vc.status = 'active'
    GROUP BY vv.optionid
  `, [round.id])).rows;
  return { round, candidates, totals, selectedOptionId: null };
}

export async function getVotingState(userEmail) {
  const db = await getDatabase();
  const base = await getCurrentVotingRound();
  if (!base.round) {
    return base;
  }
  const setting = await one(db, 'SELECT value FROM admin_settings WHERE key = ?', ['votingOpen']);
  const votingWindowOpen = (setting?.value || '1') === '1';
  const now = new Date();
  const roundEnded = base.round.endsAt ? new Date(base.round.endsAt) <= now : false;
  if (roundEnded && base.round.status === 'active') {
    base.round = await finalizeVotingRound(db, base.round.id);
  }
  base.votingWindowOpen = votingWindowOpen;
  base.votingOpen = votingWindowOpen && base.round.status === 'active' && !roundEnded;
  if (userEmail) {
    const selected = await one(db, 'SELECT optionid FROM voting_votes WHERE roundid = ? AND useremail = ?', [base.round.id, String(userEmail).trim().toLowerCase()]);
    base.selectedOptionId = selected?.optionId || null;
  }
  return base;
}

export async function castUserVote({ optionId, userEmail }) {
  const db = await getDatabase();
  const safeOption = String(optionId || '').trim();
  const safeEmail = String(userEmail || '').trim().toLowerCase();
  if (!safeOption || !safeEmail) {
    const error = new Error('נתוני הצבעה חסרים');
    error.statusCode = 400;
    throw error;
  }
  const user = await findUserByEmail(safeEmail);
  if (!user) {
    const error = new Error('יש להתחבר כדי להצביע למוצר');
    error.statusCode = 401;
    throw error;
  }
  const state = await getVotingState(safeEmail);
  if (!state.round) {
    const error = new Error('אין סבב הצבעה פעיל');
    error.statusCode = 404;
    throw error;
  }
  if (!state.votingOpen) {
    const error = new Error(state.votingWindowOpen ? 'ההצבעה נסגרה ואינה זמינה לשינויים' : 'חלון ההצבעה סגור כרגע על ידי מנהל');
    error.statusCode = 403;
    throw error;
  }
  const candidate = await one(db, "SELECT 1 FROM voting_candidates WHERE roundid = ? AND optionid = ? AND status = 'active'", [state.round.id, safeOption]);
  if (!candidate) {
    const error = new Error('אפשרות ההצבעה לא נמצאה');
    error.statusCode = 404;
    throw error;
  }
  await db.query(`
    INSERT INTO voting_votes (roundid, useremail, optionid)
    VALUES ($1, $2, $3)
    ON CONFLICT(roundid, useremail) DO UPDATE SET
      optionid = EXCLUDED.optionid,
      updatedat = CURRENT_TIMESTAMP
  `, [state.round.id, safeEmail, safeOption]);
  return getVotingState(safeEmail);
}

export async function getVotingRoundsAdmin({ status = 'work', query = '' } = {}) {
  const db = await getDatabase();
  await finalizeExpiredVotingRounds(db);
  const currentRoundId = await reconcileActiveVotingRounds(db);
  const safeStatus = String(status || 'work').trim().toLowerCase();
  const safeQuery = String(query || '').trim();
  const where = [];
  const values = [];

  if (safeStatus === 'work') {
    where.push("status IN ('active', 'draft')");
  } else if (['draft', 'active', 'closed', 'canceled', 'archived'].includes(safeStatus)) {
    where.push('status = ?');
    values.push(safeStatus);
  } else if (safeStatus !== 'all') {
    where.push("status IN ('active', 'draft')");
  }

  if (safeQuery) {
    values.push(`%${safeQuery}%`, `%${safeQuery}%`);
    where.push(`(title ILIKE $${values.length - 1} OR targetmonth ILIKE $${values.length})`);
  }

  const sql = `SELECT * FROM voting_rounds ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC`;
  const rounds = (await db.query(sql, values)).rows;
  const results = [];
  for (const round of rounds) {
    const candidates = (await db.query('SELECT * FROM voting_candidates WHERE roundid = ? ORDER BY id ASC', [round.id])).rows;
    const totals = (await db.query('SELECT optionid, COUNT(*)::int AS count FROM voting_votes WHERE roundid = ? GROUP BY optionid', [round.id])).rows;
    const totalsByOption = new Map(totals.map((row) => [row.optionId, Number(row.count || 0)]));
    results.push({
      ...round,
      isCurrentVotingRound: Number(round.id) === Number(currentRoundId),
      candidates: candidates.map((candidate) => ({ ...candidate, voteCount: totalsByOption.get(candidate.optionId) || 0 })),
    });
  }
  return results;
}

async function closeOtherOpenVotingRounds(db, exceptRoundId) {
  const { rows } = await db.query("SELECT id FROM voting_rounds WHERE status = 'active' AND id != ?", [Number(exceptRoundId) || 0]);
  for (const round of rows) {
    await finalizeVotingRound(db, round.id);
  }
}

export async function createVotingRoundAdmin({ title, targetMonth, startsAt, endsAt, status = 'draft' }) {
  const db = await getDatabase();
  const safeTitle = String(title || '').trim();
  const safeTargetMonth = String(targetMonth || formatTargetMonth()).trim();
  const safeStatus = normalizeVotingRoundStatus(status);
  const safeStartsAt = startsAt ? new Date(startsAt).toISOString() : new Date().toISOString();
  const safeEndsAt = endsAt ? new Date(endsAt).toISOString() : defaultVotingEndDate(safeTargetMonth);
  if (!safeTitle || !safeEndsAt) {
    const error = new Error('יש להזין כותרת ותאריך סיום לסבב ההצבעה');
    error.statusCode = 400;
    throw error;
  }
  if (new Date(safeEndsAt) <= new Date(safeStartsAt)) {
    const error = new Error('תאריך הסיום חייב להיות אחרי תאריך הפתיחה');
    error.statusCode = 400;
    throw error;
  }
  if (safeStatus === 'active') {
    const error = new Error('סבב חדש נוצר כטיוטה. יש להוסיף מועמדים ואז לפתוח אותו.');
    error.statusCode = 400;
    throw error;
  }
  const round = await one(db, 'INSERT INTO voting_rounds (title, targetmonth, startsat, endsat, status, allowvotechange) VALUES (?, ?, ?, ?, ?, TRUE) RETURNING *', [safeTitle, safeTargetMonth, safeStartsAt, safeEndsAt, safeStatus]);
  return { ...round, candidates: [] };
}

export async function updateVotingRound(roundId, payload = {}) {
  const db = await getDatabase();
  const current = await one(db, 'SELECT * FROM voting_rounds WHERE id = ?', [Number(roundId)]);
  if (!current) {
    const error = new Error('סבב הצבעה לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  const next = {
    title: payload.title ?? current.title,
    endsAt: payload.endsAt ?? current.endsAt,
    startsAt: payload.startsAt ?? current.startsAt,
    targetMonth: payload.targetMonth ?? current.targetMonth,
    allowVoteChange: true,
    status: payload.status ?? current.status,
  };
  const nextStatus = normalizeVotingRoundStatus(next.status);
  if (nextStatus === 'active' && new Date(next.endsAt) <= new Date()) {
    const error = new Error('לא ניתן לפתוח סבב שתאריך הסיום שלו עבר');
    error.statusCode = 400;
    throw error;
  }
  if ((current.status === 'canceled' || current.status === 'archived') && nextStatus !== current.status) {
    const error = new Error('לא ניתן לפתוח מחדש סבב שבוטל');
    error.statusCode = 400;
    throw error;
  }
  const candidateCount = await one(db, "SELECT COUNT(*)::int AS count FROM voting_candidates WHERE roundid = ? AND status = 'active'", [Number(roundId)]);
  if (nextStatus === 'active' && Number(candidateCount?.count || 0) === 0) {
    const error = new Error('לא ניתן לפתוח סבב פעיל ללא מועמדים');
    error.statusCode = 400;
    throw error;
  }
  const updated = nextStatus === 'closed'
    ? await finalizeVotingRound(db, Number(roundId))
    : await one(db, 'UPDATE voting_rounds SET title = ?, targetmonth = ?, startsat = ?, endsat = ?, status = ?, allowvotechange = ?, finalizedat = NULL, winningoptionid = ? WHERE id = ? RETURNING *', [String(next.title || '').trim(), String(next.targetMonth || '').trim(), new Date(next.startsAt).toISOString(), new Date(next.endsAt).toISOString(), nextStatus, Boolean(next.allowVoteChange), nextStatus === 'active' ? '' : current.winningOptionId || '', Number(roundId)]);
  if (updated.status === 'active') {
    await closeOtherOpenVotingRounds(db, updated.id);
  }
  return updated;
}

export async function deleteVotingRound(roundId) {
  const db = await getDatabase();
  const current = await one(db, 'SELECT * FROM voting_rounds WHERE id = ?', [Number(roundId)]);
  if (!current) {
    const error = new Error('סבב הצבעה לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  if (current.status !== 'draft') {
    const updated = await one(db, "UPDATE voting_rounds SET status = 'canceled' WHERE id = ? RETURNING id, status", [Number(roundId)]);
    return { deleted: false, archived: true, id: updated.id, status: updated.status };
  }
  const voteCount = await one(db, 'SELECT COUNT(*)::int AS count FROM voting_votes WHERE roundid = ?', [Number(roundId)]);
  if (Number(voteCount?.count || 0) > 0) {
    const error = new Error('לא ניתן למחוק סבב שכבר יש בו הצבעות. ניתן לסגור אותו במקום.');
    error.statusCode = 400;
    throw error;
  }
  const removed = await one(db, 'DELETE FROM voting_rounds WHERE id = ? RETURNING id', [Number(roundId)]);
  if (!removed) {
    const error = new Error('סבב הצבעה לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  return { deleted: true, id: removed.id };
}

export async function createVotingCandidate({ roundId, name, imageLink = '', imageBase64 = '', currentPrice = '' }) {
  const db = await getDatabase();
  const safeRoundId = Number(roundId);
  const safeName = String(name || '').trim();
  if (!Number.isInteger(safeRoundId) || safeRoundId <= 0 || !safeName) {
    const error = new Error('יש להזין שם מוצר תקין');
    error.statusCode = 400;
    throw error;
  }
  const round = await one(db, 'SELECT id FROM voting_rounds WHERE id = ?', [safeRoundId]);
  if (!round) {
    const error = new Error('סבב הצבעה לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  const fullRound = await one(db, 'SELECT status FROM voting_rounds WHERE id = ?', [safeRoundId]);
  if (fullRound.status !== 'draft') {
    const error = new Error('ניתן להוסיף מועמדים רק לסבב במצב טיוטה');
    error.statusCode = 400;
    throw error;
  }
  const resolvedImage = saveBase64Image(imageBase64, 'voting-candidate') || String(imageLink || '').trim();
  const optionId = `c${Date.now()}`;
  return one(db, 'INSERT INTO voting_candidates (roundid, optionid, name, imagelink, currentprice) VALUES (?, ?, ?, ?, ?) RETURNING *', [safeRoundId, optionId, safeName, resolvedImage, String(currentPrice || '').trim()]);
}

export async function updateVotingCandidate(candidateId, payload = {}) {
  const db = await getDatabase();
  const current = await one(db, 'SELECT vc.*, vr.status AS roundstatus FROM voting_candidates vc JOIN voting_rounds vr ON vr.id = vc.roundid WHERE vc.id = ?', [Number(candidateId)]);
  if (!current) {
    const error = new Error('מועמד לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  const requestedStatus = payload.status === undefined ? current.status : String(payload.status || '').trim();
  const statusOnlyUpdate = Object.keys(payload).every((key) => ['status'].includes(key));
  if (current.roundstatus !== 'draft' && !statusOnlyUpdate) {
    const error = new Error('ניתן לערוך פרטי מועמד רק בסבב טיוטה');
    error.statusCode = 400;
    throw error;
  }
  if (current.roundstatus === 'closed' || current.roundstatus === 'canceled' || current.roundstatus === 'archived') {
    const error = new Error('לא ניתן לשנות מועמד בסבב שנסגר או בוטל');
    error.statusCode = 400;
    throw error;
  }
  const next = {
    name: payload.name ?? current.name,
    imageLink: saveBase64Image(payload.imageBase64, 'voting-candidate') || payload.imageLink || current.imageLink,
    currentPrice: payload.currentPrice ?? current.currentPrice,
    status: VOTING_CANDIDATE_STATUSES.has(requestedStatus) ? requestedStatus : current.status,
  };
  return one(db, 'UPDATE voting_candidates SET name = ?, imagelink = ?, currentprice = ?, status = ? WHERE id = ? RETURNING *', [String(next.name || '').trim(), String(next.imageLink || '').trim(), String(next.currentPrice || '').trim(), next.status, Number(candidateId)]);
}

export async function deleteVotingCandidate(candidateId) {
  const db = await getDatabase();
  const current = await one(db, 'SELECT vc.*, vr.status AS roundstatus FROM voting_candidates vc JOIN voting_rounds vr ON vr.id = vc.roundid WHERE vc.id = ?', [Number(candidateId)]);
  if (!current) {
    const error = new Error('מועמד לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  if (current.roundstatus !== 'draft') {
    const updated = await one(db, "UPDATE voting_candidates SET status = 'canceled' WHERE id = ? RETURNING id, status", [Number(candidateId)]);
    return { deleted: false, canceled: true, id: updated.id, status: updated.status };
  }
  const removed = await one(db, 'DELETE FROM voting_candidates WHERE id = ? RETURNING id', [Number(candidateId)]);
  if (!removed) {
    const error = new Error('מועמד לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  return { deleted: true, id: removed.id };
}

export async function getForumAdminQueue({ status = 'pending', limit, offset = 0 } = {}) {
  const db = await getDatabase();
  const safeStatus = String(status || 'pending').trim();
  const where = safeStatus === 'all' ? '' : 't.status = ?';
  const params = safeStatus === 'all' ? [] : [safeStatus];
  const { rows, total } = await paginate(db, {
    select: 't.id, t.title, t.text, t.keywords, t.status, t.authorid, t.authorname, t.createdat, t.categoryid, c.name AS category',
    from: 'forum_threads t LEFT JOIN forum_categories c ON c.id = t.categoryid',
    where,
    params,
    orderBy: 't.createdat DESC',
    limit,
    offset,
    maxLimit: 100,
  });
  return { threads: rows.map((row) => ({ ...row, keywords: normalizeKeywords(row.keywords) })), total };
}

export async function updateForumThreadStatus({ threadId, status, title, text, categoryId, keywords, adminEmail }) {
  const db = await getDatabase();
  const safeThreadId = Number(threadId);
  const safeStatus = status ? String(status).trim() : null;
  if (!Number.isInteger(safeThreadId) || safeThreadId <= 0) {
    const error = new Error('עדכון סטטוס אשכול לא תקין');
    error.statusCode = 400;
    throw error;
  }
  if (safeStatus && !['pending', 'approved', 'rejected', 'deleted'].includes(safeStatus)) {
    const error = new Error('סטטוס אשכול לא נתמך');
    error.statusCode = 400;
    throw error;
  }
  const current = await one(db, 'SELECT * FROM forum_threads WHERE id = ?', [safeThreadId]);
  if (!current) {
    const error = new Error('אשכול לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  const nextTitle = String(title ?? current.title).trim();
  const nextText = String(text ?? current.text).trim();
  const nextCategoryId = Number(categoryId ?? current.categoryId);
  const nextKeywords = Array.isArray(keywords)
    ? keywords.slice(0, 3).map((item) => String(item || '').trim()).filter(Boolean)
    : normalizeKeywords(keywords ?? current.keywords);
  const nextStatus = safeStatus || current.status;
  const searchVector = `${nextTitle} ${nextText} ${nextKeywords.join(' ')}`.toLowerCase();
  const updated = await one(db, `
    UPDATE forum_threads
    SET title = ?,
        text = ?,
        categoryid = ?,
        keywords = ?,
        searchvector = ?,
        status = ?,
        isapproved = ?,
        approvedat = CASE WHEN ? = 'approved' THEN CURRENT_TIMESTAMP ELSE approvedat END,
        approvedby = CASE WHEN ? = 'approved' THEN ? ELSE approvedby END
    WHERE id = ?
    RETURNING *
  `, [
    nextTitle,
    nextText,
    nextCategoryId,
    nextKeywords.join(','),
    searchVector,
    nextStatus,
    nextStatus === 'approved',
    nextStatus,
    nextStatus,
    adminEmail || '',
    safeThreadId,
  ]);
  return updated;
}

export async function removeForumReply(replyId) {
  const db = await getDatabase();
  return one(db, 'DELETE FROM forum_replies WHERE id = ? RETURNING id', [Number(replyId)]);
}

export async function getForumRepliesByThreadId(threadId) {
  const db = await getDatabase();
  const { rows } = await db.query('SELECT * FROM forum_replies WHERE threadid = ? ORDER BY createdat ASC', [Number(threadId)]);
  return rows;
}

async function hasOtherActiveAccountBlock(db, userId, excludeBlockId) {
  const row = await one(db, `
    SELECT 1 FROM forum_blocks
    WHERE userid = ?
      AND scope = 'account'
      AND cancelledat IS NULL
      AND id != ?
      AND (blocktype = 'permanent' OR endsat IS NULL OR endsat > CURRENT_TIMESTAMP)
    LIMIT 1
  `, [Number(userId), Number(excludeBlockId) || 0]);
  return Boolean(row);
}

export async function createForumBlock({ userId, blockType, startsAt, endsAt, reasonText = '', scope = 'forum' }) {
  const db = await getDatabase();
  const safeUserId = Number(userId);
  const safeType = String(blockType || '').trim();
  const safeScope = ['forum', 'account'].includes(String(scope || '').trim()) ? String(scope || '').trim() : 'forum';
  if (!Number.isInteger(safeUserId) || safeUserId <= 0 || !['temporary', 'permanent'].includes(safeType)) {
    const error = new Error('נתוני חסימה לא תקינים');
    error.statusCode = 400;
    throw error;
  }
  if (safeType === 'temporary' && !endsAt) {
    const error = new Error('לחסימה זמנית יש להגדיר תאריך סיום');
    error.statusCode = 400;
    throw error;
  }
  if (!String(reasonText || '').trim()) {
    const error = new Error('יש לציין סיבת חסימה');
    error.statusCode = 400;
    throw error;
  }
  const block = await one(db, `
    INSERT INTO forum_blocks (userid, blocktype, startsat, endsat, reasontext, scope)
    VALUES (?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?, ?, ?)
    RETURNING *
  `, [safeUserId, safeType, startsAt || null, safeType === 'temporary' ? endsAt : null, String(reasonText || '').trim(), safeScope]);
  if (safeScope === 'account') {
    await updateUserStatus(safeUserId, 'inactive');
  }
  return block;
}

export async function cancelForumBlock(blockId, cancelledBy) {
  const db = await getDatabase();
  const safeBlockId = Number(blockId);
  const current = await one(db, 'SELECT * FROM forum_blocks WHERE id = ?', [safeBlockId]);
  const block = await one(db, 'UPDATE forum_blocks SET cancelledat = CURRENT_TIMESTAMP, cancelledby = ? WHERE id = ? RETURNING *', [String(cancelledBy || ''), safeBlockId]);
  if (current && current.scope === 'account' && !(await hasOtherActiveAccountBlock(db, current.userId, safeBlockId))) {
    await updateUserStatus(current.userId, 'active');
  }
  return block;
}

export async function updateForumBlock(blockId, payload = {}) {
  const db = await getDatabase();
  const safeBlockId = Number(blockId);
  const current = await one(db, 'SELECT * FROM forum_blocks WHERE id = ?', [safeBlockId]);
  if (!current) {
    const error = new Error('חסימה לא נמצאה');
    error.statusCode = 404;
    throw error;
  }
  const nextType = String(payload.blockType ?? current.blockType).trim();
  if (!['temporary', 'permanent'].includes(nextType)) {
    const error = new Error('סוג חסימה לא תקין');
    error.statusCode = 400;
    throw error;
  }
  const nextEndsAt = nextType === 'temporary' ? (payload.endsAt ?? current.endsAt) : null;
  if (nextType === 'temporary' && !nextEndsAt) {
    const error = new Error('לחסימה זמנית יש להגדיר תאריך סיום');
    error.statusCode = 400;
    throw error;
  }
  const nextReason = String(payload.reasonText ?? current.reasonText ?? '').trim();
  const nextScope = ['forum', 'account'].includes(String(payload.scope ?? current.scope)) ? String(payload.scope ?? current.scope) : 'forum';
  const updated = await one(db, `
    UPDATE forum_blocks
    SET blocktype = ?,
        endsat = ?,
        reasontext = ?,
        scope = ?
    WHERE id = ?
    RETURNING *
  `, [nextType, nextEndsAt, nextReason, nextScope, safeBlockId]);
  if (nextScope === 'account') {
    await updateUserStatus(current.userId, 'inactive');
  } else if (current.scope === 'account' && !(await hasOtherActiveAccountBlock(db, current.userId, safeBlockId))) {
    await updateUserStatus(current.userId, 'active');
  }
  return updated;
}

export async function getForumBlocks({ limit, offset = 0 } = {}) {
  const db = await getDatabase();
  const { rows, total } = await paginate(db, {
    select: 'b.*, u.name AS username, u.email AS useremail',
    from: 'forum_blocks b JOIN users u ON u.id = b.userid',
    orderBy: 'b.createdat DESC',
    limit,
    offset,
    maxLimit: 100,
  });
  return { blocks: rows, total };
}

export async function getForumBlocksByUserId(userId) {
  const db = await getDatabase();
  const { rows } = await db.query(`
    SELECT b.*, u.name AS username, u.email AS useremail
    FROM forum_blocks b
    JOIN users u ON u.id = b.userid
    WHERE b.userid = ?
    ORDER BY b.createdat DESC
  `, [Number(userId)]);
  return rows;
}

export async function getCommunityContentAdmin({ limit, offset = 0 } = {}) {
  const db = await getDatabase();
  const { rows, total } = await paginate(db, { from: 'community_content_items', orderBy: 'orderno ASC, id DESC', limit, offset, maxLimit: 100 });
  return { items: rows, total };
}

export async function createCommunityContentItem({ itemType, title, text, imageLink = '', imageBase64 = '', orderNo = 0, isActive = true }) {
  const db = await getDatabase();
  const resolvedImageLink = saveBase64Image(imageBase64, 'community-content') || String(imageLink || '').trim();
  return one(db, 'INSERT INTO community_content_items (itemtype, title, text, imagelink, orderno, isactive) VALUES (?, ?, ?, ?, ?, ?) RETURNING *', [itemType, title, text, resolvedImageLink, Number(orderNo || 0), Boolean(isActive)]);
}

export async function updateCommunityContentItem(itemId, payload = {}) {
  const db = await getDatabase();
  const current = await one(db, 'SELECT * FROM community_content_items WHERE id = ?', [Number(itemId)]);
  if (!current) {
    const error = new Error('פריט תוכן לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  const next = {
    itemType: payload.itemType ?? current.itemType,
    title: payload.title ?? current.title,
    text: payload.text ?? current.text,
    imageLink: saveBase64Image(payload.imageBase64, 'community-content') || payload.imageLink || current.imageLink,
    orderNo: payload.orderNo ?? current.orderNo,
    isActive: typeof payload.isActive === 'boolean' ? payload.isActive : current.isActive,
  };
  return one(db, 'UPDATE community_content_items SET itemtype = ?, title = ?, text = ?, imagelink = ?, orderno = ?, isactive = ? WHERE id = ? RETURNING *', [next.itemType, next.title, next.text, next.imageLink, Number(next.orderNo), Boolean(next.isActive), Number(itemId)]);
}

export async function deleteCommunityContentItem(itemId) {
  const db = await getDatabase();
  const removed = await one(db, 'DELETE FROM community_content_items WHERE id = ? RETURNING id', [Number(itemId)]);
  if (!removed) {
    const error = new Error('פריט תוכן לא נמצא');
    error.statusCode = 404;
    throw error;
  }
  return { deleted: true, id: removed.id };
}

