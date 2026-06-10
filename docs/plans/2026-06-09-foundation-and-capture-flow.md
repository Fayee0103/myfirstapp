# Foundation + Capture Flow Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Stand up the project foundation (backend API + Postgres + mobile app
shell with bilingual i18n) and implement the end-to-end quick-capture →
AI extraction → inbox flow, proving the core "smart inbox" loop described in
`docs/plans/2026-06-09-personal-assistant-design.md`.

**Architecture:** Monorepo with `backend/` (Node.js + TypeScript + Express +
Prisma + PostgreSQL) and `mobile/` (React Native via Expo + TypeScript +
react-i18next). The mobile app posts raw captures to the backend; the backend
runs an AI extraction service (Claude API) that structures each item and
stores results; the mobile inbox screen displays extracted items for review.

**Tech Stack:** Node.js, TypeScript, Express, Prisma, PostgreSQL, Jest,
Supertest, Anthropic SDK (`@anthropic-ai/sdk`), Expo (React Native),
react-i18next.

---

## Prerequisites

- Node.js 20+, npm
- Docker (for local Postgres) or a local Postgres instance
- An Anthropic API key (set as `ANTHROPIC_API_KEY`)
- Expo CLI (`npx expo` works without global install)

---

### Task 1: Initialize backend project

**Files:**
- Create: `backend/package.json`
- Create: `backend/tsconfig.json`
- Create: `backend/src/index.ts`
- Create: `backend/jest.config.js`
- Create: `backend/.env.example`
- Create: `backend/.gitignore`

**Step 1: Create the backend directory and initialize npm**

```bash
mkdir -p backend/src
cd backend && npm init -y
```

**Step 2: Install dependencies**

```bash
npm install express dotenv
npm install -D typescript ts-node-dev @types/node @types/express jest ts-jest @types/jest supertest @types/supertest
```

**Step 3: Create `backend/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "moduleResolution": "node",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  },
  "include": ["src", "tests"]
}
```

**Step 4: Create `backend/jest.config.js`**

```js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.ts'],
};
```

**Step 5: Create `backend/.env.example`**

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/family_assistant"
ANTHROPIC_API_KEY="sk-ant-..."
PORT=3000
```

**Step 6: Create `backend/.gitignore`**

```
node_modules
dist
.env
```

**Step 7: Create `backend/src/index.ts` with a health check**

```typescript
import express from 'express';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Backend listening on port ${port}`));
}
```

**Step 8: Write the failing test for the health check**

Create `backend/tests/health.test.ts`:

```typescript
import request from 'supertest';
import { createApp } from '../src/index';

describe('GET /health', () => {
  it('returns status ok', async () => {
    const app = createApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
```

**Step 9: Add test script to `backend/package.json`**

Edit the `scripts` section to:

```json
"scripts": {
  "dev": "ts-node-dev --respawn src/index.ts",
  "build": "tsc",
  "test": "jest"
}
```

**Step 10: Run the test to verify it passes**

Run: `cd backend && npm test`
Expected: PASS — `GET /health returns status ok`

**Step 11: Commit**

```bash
git add backend
git commit -m "feat: initialize backend project with health check"
```

---

### Task 2: Set up Postgres schema with Prisma

**Files:**
- Create: `backend/prisma/schema.prisma`
- Create: `backend/src/db.ts`
- Modify: `backend/.env.example`
- Create: `docker-compose.yml` (repo root, for local Postgres)

**Step 1: Install Prisma**

```bash
cd backend
npm install @prisma/client
npm install -D prisma
npx prisma init --datasource-provider postgresql
```

This creates `backend/prisma/schema.prisma` and `backend/.env` (already
gitignored).

**Step 2: Create `docker-compose.yml` at repo root for local Postgres**

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: family_assistant
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

**Step 3: Start Postgres**

```bash
docker compose up -d
```

**Step 4: Replace `backend/prisma/schema.prisma` with the data model**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Family {
  id         String     @id @default(uuid())
  name       String
  createdAt  DateTime   @default(now())
  members    Member[]
  categories Category[]
  items      Item[]
}

model Member {
  id           String  @id @default(uuid())
  familyId     String
  family       Family  @relation(fields: [familyId], references: [id])
  name         String
  relationship String?
  age          Int?
}

model Category {
  id       String  @id @default(uuid())
  familyId String
  family   Family  @relation(fields: [familyId], references: [id])
  name     String
  shared   Boolean @default(false)
  items    Item[]
}

model Item {
  id         String    @id @default(uuid())
  familyId   String
  family     Family    @relation(fields: [familyId], references: [id])
  rawInput   String
  type       String?
  title      String?
  dueDate    DateTime?
  categoryId String?
  category   Category? @relation(fields: [categoryId], references: [id])
  assignedTo String?
  shared     Boolean   @default(false)
  status     String    @default("inbox")
  aiMetadata Json?
  createdAt  DateTime  @default(now())
}
```

**Step 5: Set `DATABASE_URL` in `backend/.env`**

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/family_assistant"
```

**Step 6: Run the initial migration**

```bash
cd backend
npx prisma migrate dev --name init
```

Expected: migration created and applied, Prisma Client generated.

**Step 7: Create `backend/src/db.ts`**

```typescript
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
```

**Step 8: Commit**

```bash
git add backend docker-compose.yml
git commit -m "feat: add Postgres schema via Prisma"
```

---

### Task 3: Items API — create item endpoint

**Files:**
- Create: `backend/src/routes/items.ts`
- Modify: `backend/src/index.ts`
- Test: `backend/tests/items.test.ts`

**Step 1: Write the failing test**

Create `backend/tests/items.test.ts`:

```typescript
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
```

**Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- items.test.ts`
Expected: FAIL — route `/items` does not exist (404)

**Step 3: Create `backend/src/routes/items.ts`**

```typescript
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
```

**Step 4: Wire the router into `backend/src/index.ts`**

```typescript
import express from 'express';
import { itemsRouter } from './routes/items';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(itemsRouter);

  return app;
}

if (require.main === module) {
  const app = createApp();
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Backend listening on port ${port}`));
}
```

**Step 5: Run test to verify it passes**

Run: `cd backend && npm test -- items.test.ts`
Expected: PASS — both tests pass

**Step 6: Commit**

```bash
git add backend
git commit -m "feat: add POST /items endpoint"
```

---

### Task 4: AI extraction service

**Files:**
- Create: `backend/src/services/extraction.ts`
- Test: `backend/tests/extraction.test.ts`

**Step 1: Install Anthropic SDK**

```bash
cd backend
npm install @anthropic-ai/sdk
```

**Step 2: Write the failing test (with mocked Anthropic client)**

Create `backend/tests/extraction.test.ts`:

```typescript
import { extractItem } from '../src/services/extraction';

const mockCreate = jest.fn();

jest.mock('@anthropic-ai/sdk', () => {
  return jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  }));
});

describe('extractItem', () => {
  beforeEach(() => {
    mockCreate.mockReset();
  });

  it('parses a structured extraction from the AI response', async () => {
    mockCreate.mockResolvedValue({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            type: 'task',
            title: 'Buy cleats for Jake',
            due_date: '2026-06-12',
            category: 'Household',
            assigned_to: 'Jake',
            confidence: 0.92,
          }),
        },
      ],
    });

    const result = await extractItem('Jake needs new cleats by Friday');

    expect(result.type).toBe('task');
    expect(result.title).toBe('Buy cleats for Jake');
    expect(result.dueDate).toBe('2026-06-12');
    expect(result.category).toBe('Household');
    expect(result.assignedTo).toBe('Jake');
    expect(result.confidence).toBeCloseTo(0.92);
  });

  it('returns low confidence and needs_review when AI output is not valid JSON', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'not json' }],
    });

    const result = await extractItem('garbled input');

    expect(result.confidence).toBe(0);
    expect(result.needsReview).toBe(true);
  });
});
```

**Step 3: Run test to verify it fails**

Run: `cd backend && npm test -- extraction.test.ts`
Expected: FAIL — `src/services/extraction.ts` does not exist

**Step 4: Create `backend/src/services/extraction.ts`**

```typescript
import Anthropic from '@anthropic-ai/sdk';

export interface ExtractionResult {
  type: 'task' | 'event' | 'reminder' | 'note' | null;
  title: string | null;
  dueDate: string | null;
  category: string | null;
  assignedTo: string | null;
  confidence: number;
  needsReview: boolean;
}

const SYSTEM_PROMPT = `You are an extraction engine for a family assistant app.
Given a raw note from a parent (in English or Mandarin), extract a JSON object
with these fields: type (task|event|reminder|note), title (string, in the
same language as the input), due_date (ISO 8601 date string or null),
category (string, e.g. "Household" or "Personal"), assigned_to (string or
null), confidence (0-1 float reflecting how confident you are in this
extraction).

Respond with ONLY the JSON object, no other text.`;

export async function extractItem(rawInput: string): Promise<ExtractionResult> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const response = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 512,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: rawInput }],
  });

  const textBlock = response.content.find((b: any) => b.type === 'text');
  const text = textBlock && 'text' in textBlock ? textBlock.text : '';

  try {
    const parsed = JSON.parse(text);
    return {
      type: parsed.type ?? null,
      title: parsed.title ?? null,
      dueDate: parsed.due_date ?? null,
      category: parsed.category ?? null,
      assignedTo: parsed.assigned_to ?? null,
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0,
      needsReview: !parsed.confidence || parsed.confidence < 0.6,
    };
  } catch {
    return {
      type: null,
      title: null,
      dueDate: null,
      category: null,
      assignedTo: null,
      confidence: 0,
      needsReview: true,
    };
  }
}
```

**Step 5: Run test to verify it passes**

Run: `cd backend && npm test -- extraction.test.ts`
Expected: PASS — both tests pass

**Step 6: Commit**

```bash
git add backend
git commit -m "feat: add AI extraction service with Claude API"
```

---

### Task 5: Wire extraction into item creation

**Files:**
- Modify: `backend/src/routes/items.ts`
- Modify: `backend/prisma/schema.prisma` (add `needsReview` derived from status)
- Test: `backend/tests/items.test.ts`

**Step 1: Write the failing test**

Add to `backend/tests/items.test.ts` (inside the `describe('POST /items')` block):

```typescript
  it('runs AI extraction and updates the item with structured fields', async () => {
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
  });
```

Add the import at the top of the file:

```typescript
import * as extraction from '../src/services/extraction';
```

**Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- items.test.ts`
Expected: FAIL — new item is not extracted/filed (status stays `inbox`,
title is null)

**Step 3: Update `backend/src/routes/items.ts` to call extraction**

```typescript
import { Router } from 'express';
import { prisma } from '../db';
import { extractItem } from '../services/extraction';

export const itemsRouter = Router();

itemsRouter.post('/items', async (req, res) => {
  const { familyId, rawInput } = req.body;

  if (!familyId || !rawInput) {
    return res.status(400).json({ error: 'familyId and rawInput are required' });
  }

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
      aiMetadata: extraction as any,
    },
  });

  res.status(201).json(item);
});
```

Note: `category` from the extraction is intentionally not linked to a
`Category` row yet — category matching/creation is out of scope for this
plan and will be handled in a follow-up plan for the Categories surface.

**Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- items.test.ts`
Expected: PASS — all three tests pass

Note: the first test ("creates an item with raw input and inbox status")
calls the real `extractItem`, which will hit the Anthropic API unless
`ANTHROPIC_API_KEY` is set. Update that test to mock `extraction.extractItem`
too, returning `needsReview: true` so `status` stays `'inbox'`:

```typescript
  it('creates an item with raw input and inbox status', async () => {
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
```

Also add `afterEach(() => jest.restoreAllMocks())` to the describe block so
mocks don't leak between tests.

**Step 5: Run full test suite**

Run: `cd backend && npm test`
Expected: PASS — all tests pass

**Step 6: Commit**

```bash
git add backend
git commit -m "feat: run AI extraction on item creation"
```

---

### Task 6: Inbox endpoint

**Files:**
- Modify: `backend/src/routes/items.ts`
- Test: `backend/tests/items.test.ts`

**Step 1: Write the failing test**

Add a new `describe` block to `backend/tests/items.test.ts`:

```typescript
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
});
```

**Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- items.test.ts`
Expected: FAIL — `GET /items/inbox` returns 404

**Step 3: Add the route to `backend/src/routes/items.ts`**

```typescript
itemsRouter.get('/items/inbox', async (req, res) => {
  const { familyId } = req.query;

  if (!familyId || typeof familyId !== 'string') {
    return res.status(400).json({ error: 'familyId query param is required' });
  }

  const items = await prisma.item.findMany({
    where: { familyId, status: 'inbox' },
    orderBy: { createdAt: 'desc' },
  });

  res.json(items);
});
```

**Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- items.test.ts`
Expected: PASS — all tests pass

**Step 5: Commit**

```bash
git add backend
git commit -m "feat: add GET /items/inbox endpoint"
```

---

### Task 7: Initialize mobile app with Expo + TypeScript

**Files:**
- Create: `mobile/` (Expo project)
- Modify: `mobile/app.json`

**Step 1: Scaffold the Expo app**

From the repo root:

```bash
npx create-expo-app@latest mobile --template blank-typescript
```

**Step 2: Verify it runs**

```bash
cd mobile
npx expo start
```

Expected: Metro bundler starts; app loads in Expo Go / simulator showing the
default "Open up App.tsx" screen.

Stop the dev server (Ctrl+C) once verified.

**Step 3: Commit**

```bash
git add mobile
git commit -m "feat: initialize mobile app with Expo"
```

---

### Task 8: Set up i18n (English + Mandarin)

**Files:**
- Create: `mobile/src/i18n/index.ts`
- Create: `mobile/src/i18n/locales/en.json`
- Create: `mobile/src/i18n/locales/zh.json`
- Modify: `mobile/App.tsx`

**Step 1: Install i18next dependencies**

```bash
cd mobile
npm install i18next react-i18next expo-localization
```

**Step 2: Create `mobile/src/i18n/locales/en.json`**

```json
{
  "capture": {
    "placeholder": "What's on your mind?",
    "submit": "Add"
  },
  "inbox": {
    "title": "Inbox",
    "empty": "Nothing to review right now."
  }
}
```

**Step 3: Create `mobile/src/i18n/locales/zh.json`**

```json
{
  "capture": {
    "placeholder": "记录任何事项...",
    "submit": "添加"
  },
  "inbox": {
    "title": "收件箱",
    "empty": "暂无需要查看的事项。"
  }
}
```

**Step 4: Create `mobile/src/i18n/index.ts`**

```typescript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import en from './locales/en.json';
import zh from './locales/zh.json';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    zh: { translation: zh },
  },
  lng: Localization.getLocales()[0]?.languageCode === 'zh' ? 'zh' : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
```

**Step 5: Import i18n setup in `mobile/App.tsx`**

Add `import './src/i18n';` as the first line of `mobile/App.tsx`, before any
other imports.

**Step 6: Verify it runs**

```bash
cd mobile
npx expo start
```

Expected: app still loads without errors (i18n initializes silently).

Stop the dev server once verified.

**Step 7: Commit**

```bash
git add mobile
git commit -m "feat: set up i18n with English and Mandarin locales"
```

---

### Task 9: API client

**Files:**
- Create: `mobile/src/api/client.ts`
- Create: `mobile/.env.example`

**Step 1: Install dotenv support for Expo**

```bash
cd mobile
npm install -D dotenv
```

**Step 2: Create `mobile/.env.example`**

```
EXPO_PUBLIC_API_URL=http://localhost:3000
```

**Step 3: Create `mobile/src/api/client.ts`**

```typescript
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

export interface Item {
  id: string;
  familyId: string;
  rawInput: string;
  type: string | null;
  title: string | null;
  dueDate: string | null;
  status: string;
}

export async function createItem(familyId: string, rawInput: string): Promise<Item> {
  const res = await fetch(`${API_URL}/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ familyId, rawInput }),
  });

  if (!res.ok) {
    throw new Error(`Failed to create item: ${res.status}`);
  }

  return res.json();
}

export async function fetchInbox(familyId: string): Promise<Item[]> {
  const res = await fetch(`${API_URL}/items/inbox?familyId=${familyId}`);

  if (!res.ok) {
    throw new Error(`Failed to fetch inbox: ${res.status}`);
  }

  return res.json();
}
```

**Step 4: Commit**

```bash
git add mobile
git commit -m "feat: add API client for items and inbox"
```

---

### Task 10: Capture screen

**Files:**
- Create: `mobile/src/screens/CaptureScreen.tsx`
- Modify: `mobile/App.tsx`

**Step 1: Create `mobile/src/screens/CaptureScreen.tsx`**

```tsx
import React, { useState } from 'react';
import { View, TextInput, Button, StyleSheet, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { createItem } from '../api/client';

// TODO: replace with the real family ID once auth/onboarding exists
const TEMP_FAMILY_ID = 'replace-with-real-family-id';

export default function CaptureScreen() {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      await createItem(TEMP_FAMILY_ID, text.trim());
      setText('');
    } catch (err) {
      Alert.alert('Error', String(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder={t('capture.placeholder')}
        value={text}
        onChangeText={setText}
        multiline
      />
      <Button title={t('capture.submit')} onPress={handleSubmit} disabled={submitting} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, justifyContent: 'flex-end' },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 12,
    minHeight: 80,
    marginBottom: 12,
  },
});
```

**Step 2: Render `CaptureScreen` from `mobile/App.tsx`**

```tsx
import './src/i18n';
import React from 'react';
import { SafeAreaView } from 'react-native';
import CaptureScreen from './src/screens/CaptureScreen';

export default function App() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <CaptureScreen />
    </SafeAreaView>
  );
}
```

**Step 3: Manually verify**

```bash
cd mobile
npx expo start
```

With the backend running (`cd backend && npm run dev`) and a real
`familyId` substituted for `TEMP_FAMILY_ID`, type a note and tap "Add" /
"添加". Expected: no error alert; a new row appears in the `Item` table
(verify with `npx prisma studio` from `backend/`).

Stop the dev server once verified.

**Step 4: Commit**

```bash
git add mobile
git commit -m "feat: add capture screen"
```

---

### Task 11: Inbox screen

**Files:**
- Create: `mobile/src/screens/InboxScreen.tsx`
- Modify: `mobile/App.tsx`

**Step 1: Create `mobile/src/screens/InboxScreen.tsx`**

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, RefreshControl, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fetchInbox, Item } from '../api/client';

const TEMP_FAMILY_ID = 'replace-with-real-family-id';

export default function InboxScreen() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Item[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await fetchInbox(TEMP_FAMILY_ID);
      setItems(data);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('inbox.title')}</Text>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        ListEmptyComponent={<Text>{t('inbox.empty')}</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text>{item.title ?? item.rawInput}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 20, fontWeight: 'bold', marginBottom: 12 },
  row: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eee' },
});
```

**Step 2: Render both screens from `mobile/App.tsx` with simple tab state**

```tsx
import './src/i18n';
import React, { useState } from 'react';
import { SafeAreaView, View, Button } from 'react-native';
import CaptureScreen from './src/screens/CaptureScreen';
import InboxScreen from './src/screens/InboxScreen';

export default function App() {
  const [tab, setTab] = useState<'capture' | 'inbox'>('capture');

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {tab === 'capture' ? <CaptureScreen /> : <InboxScreen />}
      </View>
      <View style={{ flexDirection: 'row' }}>
        <Button title="Capture" onPress={() => setTab('capture')} />
        <Button title="Inbox" onPress={() => setTab('inbox')} />
      </View>
    </SafeAreaView>
  );
}
```

(This is a placeholder navigation; React Navigation can replace it in a
later plan once more screens exist.)

**Step 3: Manually verify the end-to-end flow**

With the backend running and a real `familyId` substituted in both
`CaptureScreen.tsx` and `InboxScreen.tsx`:

1. Start the backend: `cd backend && npm run dev`
2. Start the mobile app: `cd mobile && npx expo start`
3. On the Capture tab, submit a low-confidence note (e.g. "asdf qwerty").
4. Switch to the Inbox tab and pull to refresh.
5. Expected: the item appears in the inbox list (since extraction confidence
   was low, `status` remained `inbox`).
6. Submit a clear note (e.g. "Buy milk tomorrow") and confirm it does
   **not** appear in the inbox (it should be `status: filed`).

**Step 4: Commit**

```bash
git add mobile
git commit -m "feat: add inbox screen and basic tab navigation"
```

---

### Task 12: End-to-end verification checklist

**Files:** none (manual verification only)

**Step 1: Run all backend tests**

```bash
cd backend && npm test
```

Expected: all tests pass.

**Step 2: Confirm Postgres schema is up to date**

```bash
cd backend && npx prisma migrate status
```

Expected: "Database schema is up to date".

**Step 3: Manually exercise the full loop**

1. Create a test family row directly via `npx prisma studio` (backend) and
   note its `id`.
2. Substitute that `id` for `TEMP_FAMILY_ID` in `CaptureScreen.tsx` and
   `InboxScreen.tsx`.
3. Run backend (`npm run dev`) and mobile (`npx expo start`).
4. Capture an English note and a Mandarin note (e.g. "明天买牛奶").
5. Confirm both are processed (check `aiMetadata` in Prisma Studio) and that
   the inbox screen renders correctly with both languages.
6. Switch the device/simulator language to Chinese and confirm the UI
   labels (`capture.placeholder`, `inbox.title`, etc.) switch to Mandarin.

**Step 4: Record results**

If any step fails, file it as a follow-up — do not block this plan on issues
that belong to later plans (e.g. real auth, family onboarding, category
linking, Today view, calendar sync).

This completes the foundation + capture flow plan.
