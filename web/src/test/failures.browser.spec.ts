import { endpoints } from '@tddwitter/contract/endpoints';
import { mockEndpoint } from 'src/integrations/mockEndpoint';
import { worker } from 'src/integrations/mockServer';
import { describe, expect, it } from 'vitest';

let unhandledStatus: number | undefined;
let contractStatus: number | undefined;
const offScreen = document.createElement('button');

const send = async (path: string) => {
  const response = await fetch(path);
  return response.status;
};

describe('browser test setup', () => {
  it.fails('fails a test that sends a request without a handler', async () => {
    unhandledStatus = await send('/api/no-such-endpoint');
    expect(unhandledStatus).toBeDefined();
  });

  it('answers that request itself, so it never reaches a server', () => {
    expect(unhandledStatus).toBe(500);
  });

  it.fails('fails a test whose mock breaks the contract', async () => {
    worker.use(
      mockEndpoint(endpoints.me, ({ ok }) => ok(JSON.parse('{"id":"text"}'))),
    );
    contractStatus = await send('/api/auth/me');
    expect(contractStatus).toBeDefined();
  });

  it('answers that request, so only the setup can have failed that test', () => {
    expect(contractStatus).toBeDefined();
  });

  it.fails('fails a test with two kinds of failures', async () => {
    worker.use(
      mockEndpoint(endpoints.me, ({ ok }) => ok(JSON.parse('{"id":"text"}'))),
    );
    const statuses = [
      await send('/api/no-such-endpoint'),
      await send('/api/auth/me'),
    ];
    expect(statuses).toHaveLength(2);
  });

  it.fails('fails a test that leaves focus on an element off the screen', () => {
    offScreen.textContent = 'Off screen';
    offScreen.style.cssText = 'position: fixed; left: -500px; width: 100px';
    document.body.append(offScreen);
    expect(offScreen.isConnected).toBe(true);
  });

  it('kept that element focusable, so only the setup can have failed that test', () => {
    offScreen.focus();
    expect(document.activeElement).toBe(offScreen);
    offScreen.remove();
  });

  it('starts the next test without the failures of the last one', () => {
    expect(true).toBe(true);
  });
});
