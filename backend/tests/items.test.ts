import request from 'supertest';
import { createApp } from '../src/index';
import { prisma } from '../src/db';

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

  it('creates an item with raw input and inbox status', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/items')
      .send({ familyId, rawInput: 'Jake needs new cleats by Friday' });

    expect(res.status).toBe(201);
    expect(res.body.rawInput).toBe('Jake needs new cleats by Friday');
    expect(res.body.status).toBe('inbox');
    expect(res.body.id).toBeDefined();
  });

  it('returns 400 if rawInput is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/items').send({ familyId });
    expect(res.status).toBe(400);
  });
});
