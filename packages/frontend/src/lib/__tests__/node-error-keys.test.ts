import { describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import { NodeErrorKeys, translateNodeErrors } from '../node-error-keys';

const t = i18n.getFixedT(null, 'errors');

describe('translateNodeErrors', () => {
  it('translates the duplicate id key instead of showing it raw', () => {
    const [error] = translateNodeErrors([{ path: ['id'], message: NodeErrorKeys.DUPLICATE_ID }], t);
    expect(error?.message).toBe('ID already in use — must be unique within the automation');
  });

  it('passes plain-text schema messages through unchanged', () => {
    const [error] = translateNodeErrors(
      [
        {
          path: ['service'],
          message: 'Service must be in domain.service format (e.g., light.turn_on)',
        },
      ],
      t
    );
    expect(error?.message).toBe('Service must be in domain.service format (e.g., light.turn_on)');
  });
});
