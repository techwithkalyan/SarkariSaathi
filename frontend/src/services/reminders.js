const CONSENT_KEY = 'SARKARI_SAATHI_REMINDER_CONSENT';
const SEEN_KEY = 'SARKARI_SAATHI_REMINDER_SEEN';
const OPENINGS_SEEN_KEY = 'SARKARI_SAATHI_OPENINGS_SEEN';

const readSeen = () => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}');
  } catch {
    return {};
  }
};

export const reminderStatus = () => ({
  supported: typeof Notification !== 'undefined',
  enabled: (() => {
    try {
      return localStorage.getItem(CONSENT_KEY) === 'true'
        && typeof Notification !== 'undefined'
        && Notification.permission === 'granted';
    } catch (error) {
      console.error('Failed to read notification consent', { name: error?.name });
      return false;
    }
  })(),
});

export const enableNewMatchReminders = async (currentSchemes = [], applicantId = 'primary') => {
  if (typeof Notification === 'undefined') return 'unsupported';
  let permission;
  try {
    permission = Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
  } catch (error) {
    console.error('Failed to request notification permission', { name: error?.name });
    return 'unsupported';
  }
  if (permission !== 'granted') return 'denied';

  try {
    localStorage.setItem(CONSENT_KEY, 'true');
    const seen = {
      [applicantId || 'primary']: currentSchemes.map((scheme) => scheme.scheme_id).filter(Boolean),
    };
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch (error) {
    console.error('Failed to save notification consent', { name: error?.name });
    return 'storage-error';
  }
  return 'enabled';
};

export const disableNewMatchReminders = () => {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch (error) {
    console.error('Failed to remove notification consent', { name: error?.name });
    return false;
  }
  return true;
};

export const notifyNewMatches = (schemes = [], applicantId = 'primary') => {
  if (!reminderStatus().enabled) return false;
  try {
    const key = applicantId || 'primary';
    const currentIds = schemes.map((scheme) => scheme.scheme_id).filter(Boolean);
    const seen = readSeen();
    const previousIds = seen[key];

    if (!Array.isArray(previousIds)) {
      seen[key] = currentIds;
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
      return false;
    }

    const previous = new Set(previousIds);
    const added = schemes.filter((scheme) => scheme.scheme_id && !previous.has(scheme.scheme_id));
    seen[key] = currentIds;
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    if (added.length === 0) return false;

    const names = added.slice(0, 3).map((scheme) => scheme.name_en || scheme.name).filter(Boolean);
    new Notification('New schemes may match your profile', {
      body: names.join(', '),
      tag: `new-schemes-${key}`,
    });
    return true;
  } catch (error) {
    console.error('Failed to show new-scheme notification', { name: error?.name });
    return false;
  }
};

export const notifyUpcomingApplications = (
  schemes = [],
  applicantId = 'primary',
  now = new Date(),
) => {
  if (!reminderStatus().enabled || Number.isNaN(now.getTime())) return false;
  const end = now.getTime() + 7 * 24 * 60 * 60 * 1000;
  const upcoming = schemes.filter((scheme) => {
    if (!scheme.scheme_id || typeof scheme.application_opens_at !== 'string') return false;
    const opensAt = new Date(scheme.application_opens_at).getTime();
    return Number.isFinite(opensAt) && opensAt >= now.getTime() && opensAt <= end;
  });
  if (!upcoming.length) return false;

  try {
    const key = applicantId || 'primary';
    const seenByApplicant = JSON.parse(localStorage.getItem(OPENINGS_SEEN_KEY) || '{}');
    const seen = new Set(Array.isArray(seenByApplicant[key]) ? seenByApplicant[key] : []);
    const unseen = upcoming.filter((scheme) =>
      !seen.has(`${scheme.scheme_id}:${scheme.application_opens_at}`),
    );
    if (!unseen.length) return false;

    new Notification('Applications open within 7 days', {
      body: unseen.slice(0, 3).map((scheme) => scheme.name_en || scheme.name).filter(Boolean).join(', '),
      tag: `application-openings-${key}`,
    });
    seenByApplicant[key] = [
      ...seen,
      ...unseen.map((scheme) => `${scheme.scheme_id}:${scheme.application_opens_at}`),
    ];
    localStorage.setItem(OPENINGS_SEEN_KEY, JSON.stringify(seenByApplicant));
    return true;
  } catch (error) {
    console.error('Failed to show upcoming-application notification', { name: error?.name });
    return false;
  }
};
