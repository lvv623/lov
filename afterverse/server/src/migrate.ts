import { openDb } from './db';
const db = await openDb();
await db.close();
console.log('Datenbank ist aktuell.');
