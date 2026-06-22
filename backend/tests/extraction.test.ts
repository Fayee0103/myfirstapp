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
    expect(result.needsReview).toBe(false);
  });

  it('returns low confidence and needsReview=true when AI output is not valid JSON', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'not json' }],
    });

    const result = await extractItem('garbled input');

    expect(result.confidence).toBe(0);
    expect(result.needsReview).toBe(true);
  });

  it('marks needsReview=true when confidence is below 0.6', async () => {
    mockCreate.mockResolvedValue({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            type: 'note',
            title: 'something',
            confidence: 0.4,
          }),
        },
      ],
    });

    const result = await extractItem('vague note');

    expect(result.needsReview).toBe(true);
    expect(result.confidence).toBeCloseTo(0.4);
  });
});
