import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { loadRentRoll } from './lib/rentRollStore.js';
import { createRentRollRouter } from './routes/rentRoll.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CSV_PATH = join(__dirname, '..', '..', 'data', 'rent_roll.csv');
const PORT = process.env.PORT || 4000;

// The CSV is static for the lifetime of the process, so it's parsed once at
// startup rather than on every request.
let rentRollCache = loadRentRoll(CSV_PATH);
console.log(`Loaded ${rentRollCache.rows.length} rent roll rows (as of ${rentRollCache.asOfDate}).`);

const app = express();
app.use(cors());
app.use('/api', createRentRollRouter({ getRentRoll: () => rentRollCache }));

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Rent roll API listening on http://localhost:${PORT}`);
});
