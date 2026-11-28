import { offlineMatch } from './offlineCheck';

/* One answer produced on this device, from the bundled dataset.

   The sentence is written with the interface language's own dictionary, like
   every other answer, so an offline result cannot come back in the wrong
   language either. */

/** The opening paragraph for a match set computed here, worded like the
    server's summary so an offline result reads like any other. */
export const offlineSummary = (schemes, profile, t) => {
  if (!schemes.length) return t('offline.summary_none');

  return t('offline.summary', {
    count: schemes.length,
    state: String(profile.state || '').trim() || t('offline.anywhere'),
    first: schemes[0].name_en || schemes[0].name || '',
  });
};

/**
 * Match one profile here and describe it: `{ followUp, schemes, unlock, text }`.
 *
 * Follow-up questions still need the server's intent classification, so they
 * come back as a sentence saying so rather than as a pretended answer.
 */
export const offlineAnswer = async (profile, { messageText = null, t }) => {
  const { schemes, unlock } = await offlineMatch(profile);

  if (messageText) {
    return { followUp: true, schemes: [], unlock: null, text: t('offline.followUp') };
  }

  return { followUp: false, schemes, unlock, text: offlineSummary(schemes, profile, t) };
};
