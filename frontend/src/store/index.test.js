import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('session ID initialization', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('creates a persistent ID when randomUUID is unavailable', async () => {
    const values = new Map();
    const localStorage = {
      getItem: (key) => values.get(key) || null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    };
    vi.stubGlobal('localStorage', localStorage);
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes) => {
        bytes.fill(42);
        return bytes;
      },
    });

    const { useAppStore } = await import('./index');
    const sessionId = useAppStore.getState().sessionId;

    expect(sessionId).toMatch(/^[0-9a-f]{32}$/);
    expect(values.get('SARKARI_SAATHI_SESSION')).toBe(sessionId);
  });
});
