import { Router } from 'express';
import { prisma } from '../db';

export const itemsRouter = Router();

itemsRouter.post('/items', async (req, res) => {
  const { familyId, rawInput } = req.body;

  if (!familyId || !rawInput) {
    return res.status(400).json({ error: 'familyId and rawInput are required' });
  }

  const item = await prisma.item.create({
    data: {
      familyId,
      rawInput,
      status: 'inbox',
    },
  });

  res.status(201).json(item);
});
