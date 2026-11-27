/*
 * The languages this build ships, in one place. The switcher, the language
 * names printed inside answers, and i18next's supportedLngs all read from
 * here, so adding or removing a language is a single edit plus its dictionary.
 */
export const LANGUAGES = [
  { code: 'en', label: 'English', sub: 'EN', speech: 'en-IN' },
  { code: 'hi', label: 'हिंदी', sub: 'Hindi', speech: 'hi-IN' },
  { code: 'te', label: 'తెలుగు', sub: 'Telugu', speech: 'te-IN' },
  { code: 'ta', label: 'தமிழ்', sub: 'Tamil', speech: 'ta-IN' },
  { code: 'kn', label: 'ಕನ್ನಡ', sub: 'Kannada', speech: 'kn-IN' },
];

export const LANGUAGE_CODES = LANGUAGES.map(({ code }) => code);

export const LANGUAGE_NAMES = Object.fromEntries(
  LANGUAGES.map(({ code, label }) => [code, label])
);
