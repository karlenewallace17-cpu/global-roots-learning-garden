import { vi } from "vitest";

export interface QueryResult {
  data: unknown;
  error: { message: string } | null;
}

type FakeQuery = Promise<QueryResult> & {
  select: () => FakeQuery;
  eq: () => FakeQuery;
  order: () => FakeQuery;
  maybeSingle: () => Promise<QueryResult>;
};

/** A chainable stand-in for a Supabase query builder that resolves to `result` when awaited. */
export function fakeQuery(result: QueryResult): FakeQuery {
  const query: FakeQuery = Object.assign(Promise.resolve(result), {
    select: () => query,
    eq: () => query,
    order: () => query,
    maybeSingle: () => Promise.resolve(result),
  });
  return query;
}

/** Shared mock handles; each test file wires them up with vi.mock (the factories run lazily, after this import). */
export const supabaseMocks = {
  getUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  from: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
};
