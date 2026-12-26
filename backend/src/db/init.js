import 'dotenv/config';
import { initDatabase, getPool } from './pool.js';

const result = await initDatabase();
console.log('Database init finished:', result);
const pool = getPool();
if (pool) {
  await pool.end();
}
process.exit(0);
