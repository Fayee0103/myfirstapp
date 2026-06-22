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
with these fields:
- type: one of "task", "event", "reminder", "note", or null if the input does not fit any category
- title: string in the same language as the input
- due_date: ISO 8601 date string (YYYY-MM-DD) or null
- category: string such as "Household" or "Personal", or null
- assigned_to: string (person's name) or null
- confidence: 0-1 float reflecting how confident you are in this extraction

Respond with ONLY the JSON object, no other text.`;

const VALID_TYPES = new Set(['task', 'event', 'reminder', 'note']);

export async function extractItem(rawInput: string): Promise<ExtractionResult> {
  // Client created per call so jest.mock can intercept the constructor in tests.
  // TODO: lift to module singleton once a testable DI pattern is in place.
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 512,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: rawInput }],
  });

  const textBlock = response.content.find((b) => b.type === 'text');
  const text = textBlock && 'text' in textBlock ? textBlock.text : '';

  try {
    const parsed = JSON.parse(text);
    const confidence =
      typeof parsed.confidence === 'number' ? parsed.confidence : 0;
    // Treat the string "null" from the model as actual null for the type field
    const rawType = parsed.type;
    const type: ExtractionResult['type'] =
      VALID_TYPES.has(rawType) ? rawType : null;

    return {
      type,
      title: parsed.title ?? null,
      dueDate: parsed.due_date ?? null,
      category: parsed.category ?? null,
      assignedTo: parsed.assigned_to ?? null,
      confidence,
      needsReview: confidence < 0.6,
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
