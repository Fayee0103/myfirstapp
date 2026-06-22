import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { extractItem } from '../services/extraction';

export const itemsRouter = Router();

itemsRouter.post('/items', async (req, res) => {
  const { familyId, rawInput } = req.body;

  if (!familyId || !rawInput) {
    return res.status(400).json({ error: 'familyId and rawInput are required' });
  }

  const familyExists = await prisma.family.findUnique({ where: { id: familyId }, select: { id: true } });
  if (!familyExists) {
    return res.status(404).json({ error: 'Family not found' });
  }

  try {
    const extraction = await extractItem(rawInput);

    const item = await prisma.item.create({
      data: {
        familyId,
        rawInput,
        type: extraction.type ?? undefined,
        title: extraction.title ?? undefined,
        dueDate: extraction.dueDate ? new Date(extraction.dueDate) : undefined,
        assignedTo: extraction.assignedTo ?? undefined,
        status: extraction.needsReview ? 'inbox' : 'filed',
        aiMetadata: extraction as unknown as Prisma.InputJsonValue,
      },
    });

    res.status(201).json(item);
  } catch (err) {
    console.error('Failed to create item', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

itemsRouter.get('/items/inbox', async (req, res) => {
  const { familyId } = req.query;

  if (!familyId || typeof familyId !== 'string') {
    return res.status(400).json({ error: 'familyId query param is required' });
  }

  try {
    const items = await prisma.item.findMany({
      where: { familyId, status: 'inbox' },
      orderBy: { createdAt: 'desc' },
    });
    res.json(items);
  } catch (err) {
    console.error('Failed to fetch inbox', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});
