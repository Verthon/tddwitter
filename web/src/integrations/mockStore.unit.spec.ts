import { describe, expect, it } from 'vitest';

import { createMockStore, resetMockStores } from './mockStore';

describe('mockStore', () => {
  it('empties every created store on reset', () => {
    const likes = createMockStore<string, number>();
    const follows = createMockStore<string, boolean>();
    likes.set('1', 43);
    follows.set('2', true);

    resetMockStores();

    expect(likes.size).toBe(0);
    expect(follows.size).toBe(0);
  });
});
