import { contractViolations } from 'src/integrations/mockEndpoint';
import { allPosts } from 'src/integrations/mocks/postStore';
import { describe, expect, it } from 'vitest';

const create = (body: unknown) =>
  fetch('/api/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

describe('createComposerHandler', () => {
  it('adds a valid post to the timeline posts', async () => {
    const before = allPosts().length;

    expect((await create({ content: 'hi' })).status).toBe(201);

    expect(allPosts()).toHaveLength(before + 1);
  });

  it('leaves the timeline posts unchanged when the post breaks the contract', async () => {
    const before = allPosts();

    expect((await create({ content: 1 })).status).toBe(500);

    expect(contractViolations.splice(0)).toHaveLength(1);
    expect(allPosts()).toEqual(before);
  });
});
