// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  disableNewMatchReminders,
  enableNewMatchReminders,
  notifyNewMatches,
  notifyUpcomingApplications,
} from './reminders';

describe('consented new-scheme reminders', () => {
  let notifications;

  beforeEach(() => {
    localStorage.clear();
    notifications = [];
    class MockNotification {
      static permission = 'granted';
      static requestPermission = vi.fn(async () => 'granted');

      constructor(title, options) {
        notifications.push({ title, options });
      }
    }
    vi.stubGlobal('Notification', MockNotification);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends only new matches after an explicit opt-in baseline', async () => {
    const existing = [{ scheme_id: 'a', name: 'Existing' }];
    expect(await enableNewMatchReminders(existing, 'member-1')).toBe('enabled');
    expect(notifyNewMatches(existing, 'member-1')).toBe(false);
    expect(notifyNewMatches([
      ...existing,
      { scheme_id: 'b', name: 'New scheme' },
    ], 'member-1')).toBe(true);

    expect(notifications).toHaveLength(1);
    expect(notifications[0].options.body).toBe('New scheme');
  });

  it('does not send alerts after consent is withdrawn', async () => {
    await enableNewMatchReminders([], 'primary');
    disableNewMatchReminders();

    expect(notifyNewMatches([{ scheme_id: 'new', name: 'New scheme' }])).toBe(false);
    expect(notifications).toHaveLength(0);
  });

  it('does not enable reminders when notification permission is denied', async () => {
    globalThis.Notification.permission = 'denied';

    expect(await enableNewMatchReminders([], 'primary')).toBe('denied');
    expect(localStorage.getItem('SARKARI_SAATHI_REMINDER_CONSENT')).toBeNull();
  });

  it('alerts once for a listed opening date within seven days, only with consent', async () => {
    const now = new Date('2026-12-01T12:00:00Z');
    const opening = {
      scheme_id: 'seasonal',
      name_en: 'Seasonal scheme',
      application_opens_at: '2026-12-07T00:00:00Z',
    };

    expect(notifyUpcomingApplications([opening], 'primary', now)).toBe(false);
    await enableNewMatchReminders([], 'primary');
    expect(notifyUpcomingApplications([opening], 'primary', now)).toBe(true);
    expect(notifyUpcomingApplications([opening], 'primary', now)).toBe(false);
    expect(notifications).toHaveLength(1);
    expect(notifications[0].options.body).toBe('Seasonal scheme');
  });

  it('ignores dates outside the next week and invalid dates', async () => {
    await enableNewMatchReminders([], 'primary');
    const now = new Date('2026-12-01T12:00:00Z');

    expect(notifyUpcomingApplications([
      { scheme_id: 'later', application_opens_at: '2026-12-10T00:00:00Z' },
      { scheme_id: 'invalid', application_opens_at: 'not-a-date' },
    ], 'primary', now)).toBe(false);
    expect(notifications).toHaveLength(0);
  });
});
