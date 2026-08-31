import bcrypt from 'bcryptjs';
import { Pool } from 'pg';
import { BENEFITS_BUSINESSES, BUSINESS_DESCRIPTIONS } from '../../data/benefitsData.js';

const ADMIN_EMAIL = 'admin@hayitron.co.il';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'HayitronAdm!2026';
const ADMIN_CARD_NUMBER = process.env.ADMIN_CARD_NUMBER || '4291 0000 0000 0001';
const LEGACY_ADMIN_PASSWORDS = new Set(['admin1234']);

function isBcryptHash(value) {
  return /^\$2[aby]\$/.test(String(value || ''));
}

const camelCaseColumns = new Map([
  ['cardnumber', 'cardNumber'], ['idnumber', 'idNumber'], ['cardname', 'cardName'],
  ['createdat', 'createdAt'], ['updatedat', 'updatedAt'], ['cardid', 'cardId'],
  ['benefitid', 'benefitId'], ['userid', 'userId'], ['cardtitle', 'cardTitle'],
  ['purchasername', 'purchaserName'], ['purchaserphone', 'purchaserPhone'], ['purchaseremail', 'purchaserEmail'],
  ['holdername', 'holderName'], ['holderidnumber', 'holderIdNumber'], ['holderaddress', 'holderAddress'],
  ['holderphone', 'holderPhone'], ['holderemail', 'holderEmail'], ['holdercardname', 'holderCardName'],
  ['deliverymethod', 'deliveryMethod'], ['pickuppoint', 'pickupPoint'], ['shippingfee', 'shippingFee'],
  ['cardprice', 'cardPrice'], ['totalamount', 'totalAmount'], ['paymentstatus', 'paymentStatus'],
  ['paymentreference', 'paymentReference'], ['paymentcardlast4', 'paymentCardLast4'], ['paidat', 'paidAt'],
  ['optionid', 'optionId'], ['imagepath', 'imagePath'], ['actoremail', 'actorEmail'],
  ['entitytype', 'entityType'], ['entityid', 'entityId'], ['businessname', 'businessName'],
  ['targetprice', 'targetPrice'], ['closesat', 'closesAt'], ['detailsjson', 'detailsJson'],
  ['firstname', 'firstName'], ['lastname', 'lastName'], ['threadid', 'threadId'],
  ['categoryid', 'categoryId'], ['authorid', 'authorId'], ['authorname', 'authorName'],
  ['searchvector', 'searchVector'], ['isapproved', 'isApproved'], ['approvedat', 'approvedAt'],
  ['approvedby', 'approvedBy'], ['replycount', 'replyCount'], ['isactive', 'isActive'],
  ['startedat', 'startedAt'], ['endsat', 'endsAt'], ['blocktype', 'blockType'],
  ['reasontext', 'reasonText'], ['startsat', 'startsAt'], ['endsat', 'endsAt'],
  ['cancelledat', 'cancelledAt'], ['cancelledby', 'cancelledBy'], ['bannertext', 'bannerText'],
  ['orderno', 'orderNo'], ['itemtype', 'itemType'], ['publishedat', 'publishedAt'],
  ['productid', 'productId'], ['groupid', 'groupId'], ['imagelink', 'imageLink'],
  ['maxquantity', 'maxQuantity'], ['opensat', 'opensAt'], ['closedat', 'closedAt'],
  ['targetmonth', 'targetMonth'], ['allowvotechange', 'allowVoteChange'],
  ['finalizedat', 'finalizedAt'], ['winningoptionid', 'winningOptionId'],
  ['cardlast4', 'cardLast4'], ['cardholdername', 'cardHolderName'],
  ['cardexpmonth', 'cardExpMonth'], ['cardexpyear', 'cardExpYear'],
  ['gatewayprovider', 'gatewayProvider'], ['gatewaytransactionid', 'gatewayTransactionId'],
  ['buyername', 'buyerName'], ['buyerphone', 'buyerPhone'], ['buyeremail', 'buyerEmail'],
  ['username', 'userName'], ['useremail', 'userEmail'],
  ['roundid', 'roundId'], ['currentprice', 'currentPrice'],
  ['candidatename', 'candidateName'],
  ['currentquantity', 'currentQuantity'],
  ['benefittext', 'benefitText'], ['totalusers', 'totalUsers'], ['activeusers', 'activeUsers'],
  ['twofasecret', 'twoFactorSecret'], ['twofaenabled', 'twoFactorEnabled'],
]);

function mapRow(row) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [camelCaseColumns.get(key) || key, value]));
}

function toPostgresSql(sql) {
  let index = 0;
  const converted = sql
    .replace(/INSERT OR IGNORE INTO/gi, 'INSERT INTO')
    .replace(/\bdatetime\(([^)]+)\)/gi, '$1')
    .replace(/\?/g, () => `$${++index}`);
  return /INSERT INTO\s+(card_benefits|user_cards)\b/i.test(converted) && !/ON CONFLICT/i.test(converted)
    ? `${converted.trim().replace(/;$/, '')} ON CONFLICT DO NOTHING`
    : converted;
}

function createDatabase(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error('DATABASE_URL is required. Configure a PostgreSQL connection string.');
  }
  const pool = new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
  });
  return {
    async query(sql, values = []) {
      const result = await pool.query(toPostgresSql(sql), values);
      if (Array.isArray(result)) {
        return result;
      }
      return { ...result, rows: result.rows.map(mapRow) };
    },
    async close() { await pool.end(); },
  };
}

async function executeSchema(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, cardnumber TEXT, idnumber TEXT, address TEXT, phone TEXT, cardname TEXT, balance DOUBLE PRECISION NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', role TEXT NOT NULL DEFAULT 'user', twofasecret TEXT, twofaenabled BOOLEAN NOT NULL DEFAULT FALSE, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS twofasecret TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS twofaenabled BOOLEAN NOT NULL DEFAULT FALSE;
    CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, cardname TEXT NOT NULL, title TEXT NOT NULL, audience TEXT NOT NULL DEFAULT 'general', price TEXT NOT NULL, period TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', parentcardid TEXT);
    CREATE TABLE IF NOT EXISTS benefits (id TEXT PRIMARY KEY, businessname TEXT NOT NULL, category TEXT NOT NULL, region TEXT NOT NULL, perk TEXT NOT NULL DEFAULT '', benefittext TEXT NOT NULL DEFAULT '', logo TEXT NOT NULL DEFAULT '', detailsjson TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS card_benefits (cardid TEXT NOT NULL REFERENCES cards(id), benefitid TEXT NOT NULL REFERENCES benefits(id), PRIMARY KEY (cardid, benefitid));
    CREATE TABLE IF NOT EXISTS user_cards (userid INTEGER NOT NULL REFERENCES users(id), cardid TEXT NOT NULL REFERENCES cards(id), createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (userid, cardid));
    CREATE TABLE IF NOT EXISTS card_orders (id SERIAL PRIMARY KEY, cardid TEXT NOT NULL, cardtitle TEXT NOT NULL, cardnumber TEXT UNIQUE, purchasername TEXT NOT NULL, purchaserphone TEXT NOT NULL, purchaseremail TEXT NOT NULL, holdername TEXT NOT NULL, holderidnumber TEXT NOT NULL, holderaddress TEXT NOT NULL, holderphone TEXT NOT NULL, holderemail TEXT NOT NULL, holdercardname TEXT NOT NULL, deliverymethod TEXT NOT NULL, pickuppoint TEXT, shippingfee DOUBLE PRECISION NOT NULL DEFAULT 0, cardprice DOUBLE PRECISION NOT NULL, totalamount DOUBLE PRECISION NOT NULL, paymentstatus TEXT NOT NULL DEFAULT 'pending', paymentreference TEXT, paymentcardlast4 TEXT, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, paidat TIMESTAMPTZ);
    CREATE TABLE IF NOT EXISTS votes (id SERIAL PRIMARY KEY, month TEXT NOT NULL, optionid TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, UNIQUE(month, optionid));
    CREATE TABLE IF NOT EXISTS member_votes (month TEXT NOT NULL, useremail TEXT NOT NULL REFERENCES users(email), optionid TEXT NOT NULL, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (month, useremail));
    CREATE TABLE IF NOT EXISTS admin_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS banners (id SERIAL PRIMARY KEY, title TEXT NOT NULL, placement TEXT NOT NULL, imagepath TEXT, status TEXT NOT NULL DEFAULT 'draft', createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS broadcast_messages (id SERIAL PRIMARY KEY, subject TEXT NOT NULL, body TEXT NOT NULL, recipients INTEGER NOT NULL DEFAULT 0, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS audit_logs (id SERIAL PRIMARY KEY, actoremail TEXT NOT NULL, action TEXT NOT NULL, entitytype TEXT NOT NULL, entityid TEXT, details TEXT, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS transactions (id SERIAL PRIMARY KEY, useremail TEXT NOT NULL, businessname TEXT NOT NULL, category TEXT NOT NULL, region TEXT NOT NULL, amount DOUBLE PRECISION NOT NULL, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS community_posts (id SERIAL PRIMARY KEY, author TEXT NOT NULL, text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'visible', createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS surveys (id SERIAL PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS survey_answers (id SERIAL PRIMARY KEY, surveyid INTEGER NOT NULL REFERENCES surveys(id), label TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS purchase_groups (
      id SERIAL PRIMARY KEY,
      name TEXT,
      category TEXT,
      supplier TEXT DEFAULT '',
      product_code TEXT,
      image_url TEXT DEFAULT '',
      price DOUBLE PRECISION DEFAULT 0,
      target_price DOUBLE PRECISION DEFAULT 0,
      quantity_max INTEGER DEFAULT 0,
      quantity_sold INTEGER DEFAULT 0,
      open_date TIMESTAMPTZ,
      close_date TIMESTAMPTZ,
      status TEXT DEFAULT 'draft',
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS title TEXT;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS region TEXT;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS closesat TEXT;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS inventory INTEGER DEFAULT 0;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS targetprice DOUBLE PRECISION DEFAULT 0;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS participants INTEGER DEFAULT 0;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS createdat TIMESTAMPTZ;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS updatedat TIMESTAMPTZ;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS name TEXT;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS supplier TEXT;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS product_code TEXT;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS image_url TEXT;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS price DOUBLE PRECISION;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS target_price DOUBLE PRECISION;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS quantity_max INTEGER;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS quantity_sold INTEGER;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS open_date TIMESTAMPTZ;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS close_date TIMESTAMPTZ;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS status TEXT;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;
    ALTER TABLE purchase_groups ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
    UPDATE purchase_groups SET description = COALESCE(description, '') WHERE description IS NULL;
    UPDATE purchase_groups SET title = COALESCE(title, name, 'מוצר') WHERE title IS NULL;
    UPDATE purchase_groups SET name = COALESCE(name, title, 'מוצר') WHERE name IS NULL;
    UPDATE purchase_groups SET category = COALESCE(category, '') WHERE category IS NULL;
    UPDATE purchase_groups SET region = COALESCE(region, 'כל הארץ') WHERE region IS NULL;
    UPDATE purchase_groups SET supplier = COALESCE(supplier, '') WHERE supplier IS NULL;
    UPDATE purchase_groups SET image_url = COALESCE(image_url, '') WHERE image_url IS NULL;
    UPDATE purchase_groups SET price = COALESCE(price, targetprice, target_price, 0) WHERE price IS NULL;
    UPDATE purchase_groups SET target_price = COALESCE(target_price, targetprice, price, 0) WHERE target_price IS NULL;
    UPDATE purchase_groups SET targetprice = COALESCE(targetprice, target_price, price, 0) WHERE targetprice IS NULL;
    UPDATE purchase_groups SET quantity_max = COALESCE(quantity_max, inventory, 0) WHERE quantity_max IS NULL;
    UPDATE purchase_groups SET quantity_sold = COALESCE(quantity_sold, 0) WHERE quantity_sold IS NULL;
    UPDATE purchase_groups SET status = CASE WHEN status IN ('open', 'active') THEN 'active' WHEN status IN ('closed', 'sold_out') THEN status WHEN status IS NULL THEN 'draft' ELSE status END WHERE status IS NULL OR status = 'open' OR status = 'closed';
    UPDATE purchase_groups SET close_date = COALESCE(close_date, NULLIF(closesat, '')::timestamptz) WHERE close_date IS NULL AND NULLIF(closesat, '') IS NOT NULL;
    UPDATE purchase_groups SET open_date = COALESCE(open_date, CURRENT_TIMESTAMP) WHERE open_date IS NULL;
    UPDATE purchase_groups SET created_at = COALESCE(created_at, createdat, CURRENT_TIMESTAMP) WHERE created_at IS NULL;
    UPDATE purchase_groups SET updated_at = COALESCE(updated_at, CURRENT_TIMESTAMP) WHERE updated_at IS NULL;
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      group_id INTEGER NOT NULL REFERENCES purchase_groups(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price DOUBLE PRECISION NOT NULL,
      payment_token TEXT NOT NULL DEFAULT '',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      confirmation_email_sent BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS community_announcements (id SERIAL PRIMARY KEY, bannertext TEXT NOT NULL, isactive BOOLEAN NOT NULL DEFAULT TRUE, orderno INTEGER NOT NULL DEFAULT 0, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS forum_categories (id SERIAL PRIMARY KEY, name TEXT NOT NULL UNIQUE, isactive BOOLEAN NOT NULL DEFAULT TRUE, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS forum_threads (id SERIAL PRIMARY KEY, title TEXT NOT NULL, text TEXT NOT NULL, categoryid INTEGER REFERENCES forum_categories(id), authorid INTEGER REFERENCES users(id), authorname TEXT NOT NULL, keywords TEXT NOT NULL DEFAULT '', searchvector TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', isapproved BOOLEAN NOT NULL DEFAULT FALSE, approvedat TIMESTAMPTZ, approvedby TEXT, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS forum_replies (id SERIAL PRIMARY KEY, threadid INTEGER NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE, authorid INTEGER REFERENCES users(id), authorname TEXT NOT NULL, text TEXT NOT NULL, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS forum_blocks (id SERIAL PRIMARY KEY, userid INTEGER NOT NULL REFERENCES users(id), blocktype TEXT NOT NULL, reasontext TEXT NOT NULL DEFAULT '', startsat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, endsat TIMESTAMPTZ, cancelledat TIMESTAMPTZ, cancelledby TEXT, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    ALTER TABLE forum_blocks ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'forum';
    CREATE TABLE IF NOT EXISTS community_content_items (id SERIAL PRIMARY KEY, itemtype TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL, imagelink TEXT NOT NULL DEFAULT '', isactive BOOLEAN NOT NULL DEFAULT TRUE, orderno INTEGER NOT NULL DEFAULT 0, publishedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS purchase_group_orders (id SERIAL PRIMARY KEY, groupid INTEGER REFERENCES purchase_groups(id) ON DELETE CASCADE, useremail TEXT NOT NULL REFERENCES users(email), buyername TEXT NOT NULL, buyerphone TEXT NOT NULL, buyeremail TEXT NOT NULL, cardlast4 TEXT NOT NULL DEFAULT '', cardholdername TEXT NOT NULL DEFAULT '', cardexpmonth TEXT NOT NULL DEFAULT '', cardexpyear TEXT NOT NULL DEFAULT '', gatewayprovider TEXT NOT NULL DEFAULT 'demo', gatewaytransactionid TEXT NOT NULL DEFAULT '', paymentreference TEXT NOT NULL DEFAULT '', paymentstatus TEXT NOT NULL DEFAULT 'paid', amount DOUBLE PRECISION NOT NULL, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    ALTER TABLE purchase_group_orders ADD COLUMN IF NOT EXISTS cardlast4 TEXT NOT NULL DEFAULT '';
    ALTER TABLE purchase_group_orders ADD COLUMN IF NOT EXISTS cardholdername TEXT NOT NULL DEFAULT '';
    ALTER TABLE purchase_group_orders ADD COLUMN IF NOT EXISTS cardexpmonth TEXT NOT NULL DEFAULT '';
    ALTER TABLE purchase_group_orders ADD COLUMN IF NOT EXISTS cardexpyear TEXT NOT NULL DEFAULT '';
    ALTER TABLE purchase_group_orders ADD COLUMN IF NOT EXISTS gatewayprovider TEXT NOT NULL DEFAULT 'demo';
    ALTER TABLE purchase_group_orders ADD COLUMN IF NOT EXISTS gatewaytransactionid TEXT NOT NULL DEFAULT '';
    ALTER TABLE purchase_group_orders ADD COLUMN IF NOT EXISTS groupid INTEGER REFERENCES purchase_groups(id) ON DELETE CASCADE;
    DO $migrate_group_orders$
    BEGIN
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'purchase_group_orders' AND column_name = 'productid')
         AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'purchase_group_products') THEN
        UPDATE purchase_group_orders o
        SET groupid = p.groupid
        FROM purchase_group_products p
        WHERE o.productid = p.id AND o.groupid IS NULL;
      END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'purchase_group_orders' AND column_name = 'productid') THEN
        ALTER TABLE purchase_group_orders ALTER COLUMN productid DROP NOT NULL;
        ALTER TABLE purchase_group_orders DROP CONSTRAINT IF EXISTS purchase_group_orders_productid_fkey;
        ALTER TABLE purchase_group_orders DROP COLUMN productid;
      END IF;
    END
    $migrate_group_orders$;
    DROP TABLE IF EXISTS purchase_group_products CASCADE;
    CREATE TABLE IF NOT EXISTS voting_rounds (id SERIAL PRIMARY KEY, title TEXT NOT NULL, startsat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, endsat TIMESTAMPTZ NOT NULL, status TEXT NOT NULL DEFAULT 'draft', createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
    ALTER TABLE voting_rounds ALTER COLUMN status SET DEFAULT 'draft';
    ALTER TABLE voting_rounds ADD COLUMN IF NOT EXISTS targetmonth TEXT NOT NULL DEFAULT '';
    ALTER TABLE voting_rounds ADD COLUMN IF NOT EXISTS allowvotechange BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE voting_rounds ADD COLUMN IF NOT EXISTS finalizedat TIMESTAMPTZ;
    ALTER TABLE voting_rounds ADD COLUMN IF NOT EXISTS winningoptionid TEXT NOT NULL DEFAULT '';
    UPDATE voting_rounds SET allowvotechange = TRUE WHERE allowvotechange IS DISTINCT FROM TRUE;
    UPDATE voting_rounds SET status = 'active' WHERE status = 'open';
    CREATE TABLE IF NOT EXISTS voting_candidates (id SERIAL PRIMARY KEY, roundid INTEGER NOT NULL REFERENCES voting_rounds(id) ON DELETE CASCADE, optionid TEXT NOT NULL, name TEXT NOT NULL, imagelink TEXT NOT NULL DEFAULT '', currentprice TEXT NOT NULL DEFAULT '', createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(roundid, optionid));
    ALTER TABLE voting_candidates ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
    CREATE TABLE IF NOT EXISTS voting_votes (roundid INTEGER NOT NULL REFERENCES voting_rounds(id) ON DELETE CASCADE, useremail TEXT NOT NULL REFERENCES users(email), optionid TEXT NOT NULL, createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (roundid, useremail));
  `);
}

async function seedDatabase(db) {
  const admin = await db.query('SELECT id, password FROM users WHERE email = ?', [ADMIN_EMAIL]);
  const adminPasswordHash = isBcryptHash(ADMIN_PASSWORD) ? ADMIN_PASSWORD : await bcrypt.hash(ADMIN_PASSWORD, 12);
  if (admin.rowCount === 0) {
    await db.query('INSERT INTO users (name, email, password, cardnumber, balance, status, role) VALUES (?, ?, ?, ?, ?, ?, ?)', ['מנהל מערכת', ADMIN_EMAIL, adminPasswordHash, ADMIN_CARD_NUMBER, 0, 'active', 'admin']);
  } else {
    await db.query("UPDATE users SET role = 'admin', status = 'active', cardnumber = ? WHERE email = ?", [ADMIN_CARD_NUMBER, ADMIN_EMAIL]);
    const currentPassword = String(admin.rows[0].password || '');
    if (!isBcryptHash(currentPassword) && (LEGACY_ADMIN_PASSWORDS.has(currentPassword) || currentPassword === ADMIN_PASSWORD)) {
      await db.query('UPDATE users SET password = ? WHERE email = ?', [adminPasswordHash, ADMIN_EMAIL]);
    }
  }

  const cards = [['basic', 'ברכת הבית', 'כרטיס בסיסי', 'general', '₪19', 'לחודש', 'הטבות בסיסיות במאות עסקים', null], ['beit-naaman-men', 'בית נאמן', 'בית נאמן לגברים', 'men', '₪49', 'לחודש', 'הטבות מותאמות לגברים', 'beit-naaman'], ['beit-naaman-women', 'בית נאמן', 'בית נאמן לנשים', 'women', '₪49', 'לחודש', 'הטבות מותאמות לנשים', 'beit-naaman'], ['ben-bait', 'בן בית', 'כרטיס תושבי חו"ל', 'overseas', '₪89', 'לחודש', 'הטבות ייחודיות לתושבי חו"ל', null]];
  for (const card of cards) await db.query('INSERT INTO cards (id, cardname, title, audience, price, period, description, parentcardid) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET cardname = EXCLUDED.cardname, title = EXCLUDED.title, audience = EXCLUDED.audience, price = EXCLUDED.price, period = EXCLUDED.period, description = EXCLUDED.description, parentcardid = EXCLUDED.parentcardid', card);

  const menCategories = new Set(['ביגוד גברים', 'ביגוד חסידי', 'כובעים', 'רכבים וטיסות', 'ארבעת המינים', 'תשמישי קדושה', 'ספרים', 'ביטוחים', 'סלולר', 'אלקטרוניקה ותאורה', 'חשמל']);
  const womenCategories = new Set(['ביגוד נשים', 'תכשיטים ושעונים', 'בשמים', 'אופנה', 'ריהוט ומזרונים']);
  const sharedCategories = new Set(['כללי', 'מזון', 'אוכל ומסעדנות', 'אופטיקה', 'נעליים', 'בגדי ילדים', 'פנאי ותיירות', 'כלי כתיבה וצעצועים', 'אחר', 'מצעים וכלי בית']);
  for (const business of BENEFITS_BUSINESSES) {
    const details = { ...business, description: BUSINESS_DESCRIPTIONS[business.name] || '' };
    await db.query('INSERT INTO benefits (id, businessname, category, region, perk, benefittext, logo, detailsjson) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET businessname = EXCLUDED.businessname, category = EXCLUDED.category, region = EXCLUDED.region, perk = EXCLUDED.perk, benefittext = EXCLUDED.benefittext, logo = EXCLUDED.logo, detailsjson = EXCLUDED.detailsjson', [business.id, business.name, business.cat || '', business.region || '', business.perk || '', business.benefitText || '', business.logo || '', JSON.stringify(details)]);
    await db.query('INSERT INTO card_benefits (cardid, benefitid) VALUES (?, ?)', ['basic', business.id]);
    if (menCategories.has(business.cat) || sharedCategories.has(business.cat)) await db.query('INSERT INTO card_benefits (cardid, benefitid) VALUES (?, ?)', ['beit-naaman-men', business.id]);
    if (womenCategories.has(business.cat) || sharedCategories.has(business.cat)) await db.query('INSERT INTO card_benefits (cardid, benefitid) VALUES (?, ?)', ['beit-naaman-women', business.id]);
  }
  await db.query("INSERT INTO admin_settings (key, value) VALUES ('votingOpen', '1') ON CONFLICT (key) DO NOTHING");
  await db.query("INSERT INTO community_announcements (bannertext, isactive, orderno) VALUES ('קבוצת רכישה חדשה נפתחה', TRUE, 1) ON CONFLICT DO NOTHING");
  await db.query("INSERT INTO community_announcements (bannertext, isactive, orderno) VALUES ('נותרו 3 ימים להצבעה החודשית', TRUE, 2) ON CONFLICT DO NOTHING");

  const categorySeeds = ['צרכנות', 'חינוך', 'בית ומשפחה', 'פנאי', 'שונות'];
  for (const name of categorySeeds) {
    await db.query('INSERT INTO forum_categories (name, isactive) VALUES (?, TRUE) ON CONFLICT (name) DO NOTHING', [name]);
  }

  await db.query("INSERT INTO community_content_items (itemtype, title, text, orderno) VALUES ('article', 'כלכלה נבונה למשפחה', 'תכנון תקציב חודשי מתחיל במעקב פשוט אחרי הוצאות קבועות ומשתנות.', 1) ON CONFLICT DO NOTHING");
  await db.query("INSERT INTO community_content_items (itemtype, title, text, orderno) VALUES ('survey', 'סקר שוק מוצרי יסוד', 'סקירה חודשית של רמות מחירים בין רשתות מובילות.', 2) ON CONFLICT DO NOTHING");
  await db.query("INSERT INTO community_content_items (itemtype, title, text, orderno) VALUES ('guide', 'איך עובדות קבוצות הרכישה', 'המנהל מעלה מוצרים, הקהילה מצביעה, ולאחר הסגירה מתבצעת רכישה מרוכזת.', 3) ON CONFLICT DO NOTHING");

  const existingRound = await db.query("SELECT id FROM voting_rounds WHERE status = 'active' ORDER BY id DESC LIMIT 1");
  if (!existingRound.rowCount) {
    const now = new Date();
    const targetMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const endOfMonth = new Date(now.getFullYear(), now.getMonth(), 25, 23, 59, 59);
    const { rows: createdRound } = await db.query("INSERT INTO voting_rounds (title, targetmonth, startsat, endsat, status) VALUES (?, ?, CURRENT_TIMESTAMP, ?, 'active') RETURNING id", ['הצבעת מוצר לחודש הבא', targetMonth, endOfMonth.toISOString()]);
    const roundId = createdRound[0].id;
    const candidates = [
      ['stroller', 'עגלת תינוקות פרימיום', '', '₪890 במקום ₪1,450'],
      ['freezer', 'מקפיא 5 מגירות', '', '₪1,290 במקום ₪1,890'],
      ['oven', 'תנור אפייה משולב', '', '₪2,190 במקום ₪2,990'],
    ];
    for (const [optionId, name, imageLink, currentPrice] of candidates) {
      await db.query('INSERT INTO voting_candidates (roundid, optionid, name, imagelink, currentprice) VALUES (?, ?, ?, ?, ?)', [roundId, optionId, name, imageLink, currentPrice]);
    }
  }
}

let databasePromise;

export async function initializeDatabase(connectionString) {
  const db = createDatabase(connectionString);
  await executeSchema(db);
  await seedDatabase(db);
  return db;
}

export function getDatabase() {
  if (!databasePromise) databasePromise = initializeDatabase();
  return databasePromise;
}

export async function closeDatabase() {
  if (databasePromise) await (await databasePromise).close();
}
