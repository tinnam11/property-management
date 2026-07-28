import { Router } from 'express';

function createRentRollRouter({ getRentRoll }) {
  const router = Router();

  router.get('/rent-roll', (req, res) => {
    try {
      const data = getRentRoll();
      res.json(data);
    } catch (err) {
      console.error('Failed to load rent roll:', err);
      res.status(500).json({ error: 'Failed to load rent roll data.' });
    }
  });

  return router;
}

export { createRentRollRouter };
