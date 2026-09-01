import 'dotenv/config';
import { closeDatabase, getDatabase } from '../src/backend/db/database.js';
import {
  createCommunityAnnouncement,
  createCommunityContentItem,
  createForumBlock,
  createForumThread,
  createPurchaseGroup,
  findUserByEmail,
  getForumCategories,
  registerUser,
  updatePurchaseGroup,
} from '../src/backend/services/userService.js';

const DEMO_PREFIX = 'הדגמה - טעינה מדורגת';
const DEMO_COUNT = 15;
const DEMO_USER_EMAIL = 'demo-pagination-seed@example.com';
const DEMO_THREAD_AUTHOR_EMAIL = 'demo-pagination-seed-author@example.com';

async function ensureDemoUser(email, name) {
  const existing = await findUserByEmail(email);
  if (existing) return existing;
  return registerUser({
    name,
    email,
    password: 'demo-password',
    idNumber: '000000000',
    address: 'רחוב הדגמה 1',
    phone: '0500000000',
    cardName: name,
  });
}

async function seedAnnouncements(db) {
  const { rows } = await db.query('SELECT bannertext FROM community_announcements WHERE bannertext LIKE ?', [`${DEMO_PREFIX}%`]);
  const existing = new Set(rows.map((row) => row.bannertext));
  let created = 0;
  for (let index = 1; index <= DEMO_COUNT; index += 1) {
    const bannerText = `${DEMO_PREFIX} - הודעה ${String(index).padStart(2, '0')}`;
    if (existing.has(bannerText)) continue;
    await createCommunityAnnouncement({ bannerText, orderNo: index, isActive: true });
    created += 1;
  }
  return created;
}

async function seedCommunityContent(db) {
  const { rows } = await db.query('SELECT title FROM community_content_items WHERE title LIKE ?', [`${DEMO_PREFIX}%`]);
  const existing = new Set(rows.map((row) => row.title));
  let created = 0;
  for (let index = 1; index <= DEMO_COUNT; index += 1) {
    const title = `${DEMO_PREFIX} - תוכן ${String(index).padStart(2, '0')}`;
    if (existing.has(title)) continue;
    await createCommunityContentItem({ itemType: 'article', title, text: 'רשומת הדגמה לבדיקת טעינת תוכן קהילתי בחלקים.', orderNo: index });
    created += 1;
  }
  return created;
}

async function seedBroadcasts(db) {
  const { rows } = await db.query('SELECT subject FROM broadcast_messages WHERE subject LIKE ?', [`${DEMO_PREFIX}%`]);
  const existing = new Set(rows.map((row) => row.subject));
  let created = 0;
  for (let index = 1; index <= DEMO_COUNT; index += 1) {
    const subject = `${DEMO_PREFIX} - דיוור ${String(index).padStart(2, '0')}`;
    if (existing.has(subject)) continue;
    await db.query('INSERT INTO broadcast_messages (subject, body, recipients) VALUES (?, ?, ?)', [subject, 'תוכן הדגמה לבדיקת טעינת יומן הדיוור בחלקים.', 0]);
    created += 1;
  }
  return created;
}

async function seedForumBlocks(db, demoUserId) {
  const { rows } = await db.query('SELECT reasontext FROM forum_blocks WHERE reasontext LIKE ?', [`${DEMO_PREFIX}%`]);
  const existing = new Set(rows.map((row) => row.reasontext));
  const endsAt = new Date(Date.now() + 365 * 86400000).toISOString();
  let created = 0;
  for (let index = 1; index <= DEMO_COUNT; index += 1) {
    const reasonText = `${DEMO_PREFIX} - חסימה ${String(index).padStart(2, '0')}`;
    if (existing.has(reasonText)) continue;
    await createForumBlock({ userId: demoUserId, blockType: 'temporary', endsAt, reasonText, scope: 'forum' });
    created += 1;
  }
  return created;
}

async function seedPendingForumThreads(db, demoUserEmail) {
  const categories = await getForumCategories();
  const categoryId = categories[0]?.id;
  if (!categoryId) return 0;
  const { rows } = await db.query('SELECT title FROM forum_threads WHERE title LIKE ?', [`${DEMO_PREFIX}%`]);
  const existing = new Set(rows.map((row) => row.title));
  let created = 0;
  for (let index = 1; index <= DEMO_COUNT; index += 1) {
    const title = `${DEMO_PREFIX} - אשכול ${String(index).padStart(2, '0')}`;
    if (existing.has(title)) continue;
    await createForumThread({ title, text: 'תוכן אשכול הדגמה לבדיקת טעינת תור האישור בחלקים.', categoryId, keywords: ['הדגמה'], userEmail: demoUserEmail });
    created += 1;
  }
  return created;
}

async function seedPurchaseGroupTab(db, status) {
  const { rows } = await db.query('SELECT title FROM purchase_groups WHERE title LIKE ? AND status = ?', [`${DEMO_PREFIX}%`, status === 'archived' ? 'archived' : status]);
  const existing = new Set(rows.map((row) => row.title));
  let created = 0;
  for (let index = 1; index <= DEMO_COUNT; index += 1) {
    const title = `${DEMO_PREFIX} - קבוצה ${status} ${String(index).padStart(2, '0')}`;
    if (existing.has(title)) continue;
    const group = await createPurchaseGroup({
      title,
      description: 'רשומת הדגמה לבדיקת טעינת קבוצות רכישה בחלקים.',
      category: 'בית וגינה',
      region: 'כל הארץ',
      supplier: `ספק הדגמה ${index}`,
      closesAt: new Date(Date.now() + (index + 2) * 86400000).toISOString(),
      inventory: 20 + index,
      targetPrice: 50 + index * 10,
      status: status === 'archived' ? 'closed' : status,
    });
    if (status === 'archived') {
      await updatePurchaseGroup(group.id, { status: 'archived' });
    }
    created += 1;
  }
  return created;
}

try {
  const db = await getDatabase();
  const demoUser = await ensureDemoUser(DEMO_USER_EMAIL, 'משתמש הדגמה - חסימות');
  const threadAuthor = await ensureDemoUser(DEMO_THREAD_AUTHOR_EMAIL, 'משתמש הדגמה - אשכולות');
  const results = {
    announcements: await seedAnnouncements(db),
    communityContent: await seedCommunityContent(db),
    broadcasts: await seedBroadcasts(db),
    forumBlocks: await seedForumBlocks(db, demoUser.id),
    pendingForumThreads: await seedPendingForumThreads(db, threadAuthor.email),
    purchaseGroupsDraft: await seedPurchaseGroupTab(db, 'draft'),
    purchaseGroupsClosed: await seedPurchaseGroupTab(db, 'closed'),
    purchaseGroupsArchived: await seedPurchaseGroupTab(db, 'archived'),
  };
  console.log('Admin pagination demo seed complete:', results);
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
