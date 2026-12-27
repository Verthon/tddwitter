import { FetchError } from 'ofetch';
import { describe, expect, it } from 'vitest';

import { errorMessageKey } from './errorMessageKey';

const failureWith = (data: unknown) => {
  const error = new FetchError('failed');
  error.data = data;
  return error;
};

describe('errorMessageKey', () => {
  it.each([
    ['a code without its own text', { error: { code: 'INTERNAL_ERROR' } }],
    ['the name of an object member', { error: { code: 'toString' } }],
    ['a body without a code', { message: 'Bad gateway' }],
    ['a body that is not json', '<html></html>'],
  ])('uses the general text for %s', (_, data) => {
    expect(errorMessageKey(failureWith(data))).toBe('core.error.generic');
  });

  it('uses the general text for a failure that is not an api answer', () => {
    expect(errorMessageKey(new TypeError('Failed to fetch'))).toBe(
      'core.error.generic',
    );
  });
});
