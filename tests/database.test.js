import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeDatabase } from '../src/backend/db/database.js';
import { BENEFITS_BUSINESSES } from '../src/data/benefitsData.js';

test('initializeDatabase creates the users table', { skip: !process.env.DATABASE_URL }, async () => {
  const db = await initializeDatabase();

  const row = (await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users'")).rows[0];
  assert.ok(row, 'expected users table to exist');

  await db.close();
});

test('member_votes allows one monthly selection per member', { skip: !process.env.DATABASE_URL }, async () => {
  const db = await initializeDatabase();
  const email = `vote-test-${Date.now()}@example.com`;

  await db.query(`
    INSERT INTO users (name, email, password, cardNumber, balance, status, role)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, ['Vote Test', email, 'test-password', '4291 0000 0000 0002', 0, 'active', 'user']);

  await db.query(`
    INSERT INTO member_votes (month, userEmail, optionId)
    VALUES (?, ?, ?)
    ON CONFLICT(month, userEmail) DO UPDATE SET optionId = excluded.optionId
  `, ['2026-08', email, 'stroller']);
  await db.query(`
    INSERT INTO member_votes (month, userEmail, optionId)
    VALUES (?, ?, ?)
    ON CONFLICT(month, userEmail) DO UPDATE SET optionId = excluded.optionId
  `, ['2026-08', email, 'freezer']);

  const { rows } = await db.query('SELECT optionId FROM member_votes WHERE month = ? AND userEmail = ?', ['2026-08', email]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].optionId, 'freezer');

  await db.close();
});

test('business branches do not contain placeholder values', () => {
  const invalidBranches = BENEFITS_BUSINESSES.flatMap((business) => {
    const branches = Array.isArray(business.branches) ? business.branches : [];
    return branches.filter((branch) => {
      const city = String(branch?.city ?? '').trim();
      const address = String(branch?.address ?? '').trim();
      return city === 'לא זמין' || address === 'לא זמין';
    });
  });

  assert.deepEqual(invalidBranches, [], 'found businesses with placeholder branches');
});
