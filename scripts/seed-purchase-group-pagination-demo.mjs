import 'dotenv/config';
import { closeDatabase, getDatabase } from '../src/backend/db/database.js';
import { createPurchaseGroup } from '../src/backend/services/userService.js';

const DEMO_PREFIX = 'הדגמה - טעינה מדורגת';
const demoGroups = Array.from({ length: 15 }, (_, index) => ({
  title: `${DEMO_PREFIX} ${String(index + 1).padStart(2, '0')}`,
  description: 'רשומת הדגמה לבדיקת טעינת קבוצות רכישה בחלקים.',
  category: index % 2 === 0 ? 'בית וגינה' : 'חינוך',
  region: index % 3 === 0 ? 'ירושלים והסביבה' : 'כל הארץ',
  supplier: `ספק הדגמה ${index + 1}`,
  closesAt: new Date(Date.now() + (index + 2) * 86400000).toISOString(),
  inventory: 20 + index,
  targetPrice: 50 + index * 10,
  status: 'active',
}));

try {
  const db = await getDatabase();
  const { rows } = await db.query('SELECT title FROM purchase_groups WHERE title LIKE ?', [`${DEMO_PREFIX}%`]);
  const existingTitles = new Set(rows.map((row) => row.title));
  let created = 0;

  for (const group of demoGroups) {
    if (existingTitles.has(group.title)) continue;
    await createPurchaseGroup(group);
    created += 1;
  }

  console.log(`Purchase-group pagination demos ready. Created ${created}; total ${demoGroups.length}.`);
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}