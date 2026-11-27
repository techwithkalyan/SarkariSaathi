// Everything the site claims about its data comes from here. The count must
// match backend/src/database/schemes.json, and the reviewed date is when those
// eligibility rules were last checked against the official guidelines. Update
// both when the dataset changes — never quote a round "500+" style number.
export const SCHEME_COUNT = 15;

// Fallback when a browser cannot format the date in the chosen language.
const DATA_REVIEWED = 'November 2026';

export const DATA_SOURCE = 'myScheme & official department portals';

// Same month as DATA_REVIEWED, as a date, so each language can write it the way
// it writes months (नवंबर 2026, నవంబర్ 2026, …) instead of hard-coding English.
const REVIEWED_AT = new Date('2026-11-01T00:00:00Z');

export const formatReviewed = (language = 'en') => {
  try {
    return REVIEWED_AT.toLocaleDateString(`${language}-IN`, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return DATA_REVIEWED;
  }
};
