import { Router } from 'express';
import { prisma } from '../db';

export const itemsRouter = Router();

itemsRouter.post('/items', async (req, res) => {
  const { familyId, rawInput } = req.body;

  if (!familyId || !rawInput) {
    return res.status(400).json({ error: 'familyId and rawInput are required' });
  }

  try {
    const item = await prisma.item.create({
      data: {
        familyId,
        rawInput,
        status: 'inbox',
      },
    });
    res.status(201).json(item);
  } catch (err) {
    console.error('Failed to create item', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});
