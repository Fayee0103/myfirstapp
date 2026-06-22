import request from 'supertest';
import { createApp } from '../src/index';
import { prisma } from '../src/db';
import * as extraction from '../src/services/extraction';

describe('POST /items', () => {
  let familyId: string;

  beforeAll(async () => {
    const family = await prisma.family.create({ data: { name: 'Test Family' } });
    familyId = family.id;
  });

  afterAll(async () => {
    await prisma.item.deleteMany({ where: { familyId } });
    await prisma.family.delete({ where: { id: familyId } });
    await prisma.$disconnect();
  });

  afterEach(() => jest.restoreAllMocks());

  it('creates an item with raw input and inbox status when extraction is low confidence', async () => {
    jest.spyOn(extraction, 'extractItem').mockResolvedValue({
      type: null,
      title: null,
      dueDate: null,
      category: null,
      assignedTo: null,
      confidence: 0,
      needsReview: true,
    });

    const app = createApp();
    const res = await request(app)
      .post('/items')
      .send({ familyId, rawInput: 'Jake needs new cleats by Friday' });

    expect(res.status).toBe(201);
    expect(res.body.rawInput).toBe('Jake needs new cleats by Friday');
    expect(res.body.status).toBe('inbox');
    expect(res.body.id).toBeDefined();
  });

  it('files the item when extraction has high confidence', async () => {
    jest.spyOn(extraction, 'extractItem').mockResolvedValue({
      type: 'task',
      title: 'Buy cleats for Jake',
      dueDate: '2026-06-12T00:00:00.000Z',
      category: 'Household',
      assignedTo: 'Jake',
      confidence: 0.92,
      needsReview: false,
    });

    const app = createApp();
    const res = await request(app)
      .post('/items')
      .send({ familyId, rawInput: 'Jake needs new cleats by Friday' });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Buy cleats for Jake');
    expect(res.body.type).toBe('task');
    expect(res.body.status).toBe('filed');
    expect(res.body.dueDate).toBeDefined();
  });

  it('returns 400 with error message if rawInput is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/items').send({ familyId });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('returns 400 with error message if familyId is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/items').send({ rawInput: 'buy milk' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

describe('GET /items/inbox', () => {
  let familyId: string;

  beforeAll(async () => {
    const family = await prisma.family.create({ data: { name: 'Inbox Test Family' } });
    familyId = family.id;
    await prisma.item.createMany({
      data: [
        { familyId, rawInput: 'needs review item', status: 'inbox' },
        { familyId, rawInput: 'filed item', status: 'filed', title: 'Filed' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.item.deleteMany({ where: { familyId } });
    await prisma.family.delete({ where: { id: familyId } });
  });

  it('returns only items with status inbox for the family', async () => {
    const app = createApp();
    const res = await request(app).get(`/items/inbox?familyId=${familyId}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].rawInput).toBe('needs review item');
  });

  it('returns 400 if familyId query param is missing', async () => {
    const app = createApp();
    const res = await request(app).get('/items/inbox');
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});
