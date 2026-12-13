// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { clearHistory } = vi.hoisted(() => ({
  clearHistory: vi.fn(),
}));

vi.mock('idb', () => ({
  openDB: vi.fn(async () => ({
    transaction: () => ({
      objectStore: () => ({ clear: clearHistory }),
      done: Promise.resolve(),
    }),
  })),
}));

import { storage } from './storage';

describe('storage.clearSavedData', () => {
  beforeEach(() => {
    localStorage.setItem('SARKARI_SAATHI_DRAFT_PROFILE', '{"data":{"state":"Bihar"}}');
    localStorage.setItem('SARKARI_SAATHI_SESSION', 'old-session');
    localStorage.setItem('SARKARI_SAATHI_LANG', 'hi');
    localStorage.setItem('SARKARI_SAATHI_HOUSEHOLD', '[]');
    localStorage.setItem('SARKARI_SAATHI_DOCUMENT_READINESS', '{}');
    localStorage.setItem('SARKARI_SAATHI_REMINDER_CONSENT', 'true');
    localStorage.setItem('SARKARI_SAATHI_ACTIVE_APPLICANT', '{"id":"member-1"}');
    localStorage.setItem('SARKARI_SAATHI_REMINDER_SEEN', '{}');
    clearHistory.mockReset().mockResolvedValue(undefined);
  });

  describe('profile retention preference', () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it('expires the profile draft after 24 hours by default', () => {
      localStorage.setItem('SARKARI_SAATHI_DRAFT_PROFILE', JSON.stringify({
        data: { state: 'Bihar' },
        timestamp: Date.now() - 25 * 60 * 60 * 1000,
      }));

      expect(storage.getDraftProfile()).toBeNull();
    });

    it('keeps a profile draft without expiry after explicit opt-in', () => {
      const profile = { state: 'Bihar' };
      storage.setRememberProfile(true, profile);
      const stored = JSON.parse(localStorage.getItem('SARKARI_SAATHI_DRAFT_PROFILE'));
      stored.timestamp = Date.now() - 30 * 24 * 60 * 60 * 1000;
      localStorage.setItem('SARKARI_SAATHI_DRAFT_PROFILE', JSON.stringify(stored));

      expect(storage.getDraftProfile()).toEqual(profile);
      expect(storage.getRememberProfile()).toBe(true);
    });
  });

  it('clears chat history and personal keys while preserving language preference', async () => {
    await storage.clearSavedData();

    expect(clearHistory).toHaveBeenCalledOnce();
    expect(localStorage.getItem('SARKARI_SAATHI_DRAFT_PROFILE')).toBeNull();
    expect(localStorage.getItem('SARKARI_SAATHI_SESSION')).toBeNull();
    expect(localStorage.getItem('SARKARI_SAATHI_HOUSEHOLD')).toBeNull();
    expect(localStorage.getItem('SARKARI_SAATHI_DOCUMENT_READINESS')).toBeNull();
    expect(localStorage.getItem('SARKARI_SAATHI_REMINDER_CONSENT')).toBeNull();
    expect(localStorage.getItem('SARKARI_SAATHI_ACTIVE_APPLICANT')).toBeNull();
    expect(localStorage.getItem('SARKARI_SAATHI_REMINDER_SEEN')).toBeNull();
    expect(localStorage.getItem('SARKARI_SAATHI_LANG')).toBe('hi');
  });

  it('surfaces IndexedDB errors and leaves local keys intact', async () => {
    clearHistory.mockRejectedValueOnce(new Error('database unavailable'));

    await expect(storage.clearSavedData()).rejects.toThrow('database unavailable');
    expect(localStorage.getItem('SARKARI_SAATHI_DRAFT_PROFILE')).not.toBeNull();
    expect(localStorage.getItem('SARKARI_SAATHI_SESSION')).toBe('old-session');
  });
});
