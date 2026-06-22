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
  const res = await fetch(`${API_URL}/items/inbox?${new URLSearchParams({ familyId }).toString()}`);

  if (!res.ok) {
    throw new Error(`Failed to fetch inbox: ${res.status}`);
  }

  return res.json();
}
