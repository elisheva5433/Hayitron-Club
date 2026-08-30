import 'dotenv/config';
import { closeDatabase, getDatabase } from '../src/backend/db/database.js';

try {
  await getDatabase();
  console.log('Database schema and seed data are up to date.');
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}