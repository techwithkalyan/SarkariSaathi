import { formatReply } from '../utils/replyText';
import { offlineMatch } from './offlineCheck';

/* Where one answer comes from.

   The API is tried first. If the browser is offline, the request throws, or the
   API answers with anything other than a success payload, the same check runs
   against the bundled dataset on this device — the whole reason the app is
   usable with no signal. This lives outside the hook so that branch can be
   tested without a DOM. */

/** The opening paragraph for a match set computed here, worded like the
    server's summary so an offline result reads like any other. */
const offlineSummary = (schemes, profile, t) => {
  if (!schemes.length) return t('offline.summary_none');

  return t('offline.summary', {
    count: schemes.length,
    state: String(profile.state || '').trim() || t('offline.anywhere'),
    first: schemes[0].name_en || schemes[0].name || '',
  });
};

const safeErrorDetails = (error) => {
  const details = {};
  if (typeof error?.name === 'string') details.name = error.name;
  if (typeof error?.code === 'string') details.code = error.code;
  if (Number.isInteger(error?.response?.status)) details.status = error.response.status;
  return details;
};

/**
 * Match on this device. Follow-up questions still need the server's intent
 * classification, so they come back as a sentence saying so rather than as a
 * pretended answer.
 */
const fromDataset = async ({ profile, messageText, t, fallbackKey, log }) => {
  try {
    const { schemes, unlock, almostEligible } = await offlineMatch(profile);

    if (messageText) return { kind: 'message', botText: t('offline.followUp') };

    const summary = offlineSummary(schemes, profile, t);
    return {
      kind: 'results',
      schemes,
      summary,
      unlock,
      almostEligible,
      offline: true,
      botText: summary,
    };
  } catch (error) {
    log.error('Offline match failed:', safeErrorDetails(error));
    return { kind: 'failed', botText: t(fallbackKey) };
  }
};

/**
 * Resolve a check or a follow-up into what the interface should show.
 *
 * Returns one of:
 *   { kind: 'results', schemes, summary, unlock, offline, botText }
 *   { kind: 'message', botText }   follow-up answered, or deferred while offline
 *   { kind: 'failed', botText }    nothing could answer
 */
export const resolveCheck = async ({
  profile,
  messageText = null,
  language,
  t,
  send,
  isOnline = true,
  log = console,
}) => {
  const dataset = (fallbackKey) =>
    fromDataset({ profile, messageText, t, fallbackKey, log });

  // No point waiting out a request timeout when the browser already knows
  // there is no connection.
  if (!isOnline) return dataset('messages.offlineBody');

  try {
    const response = await send();

    if (response?.status === 'success') {
      const {
        schemes = [],
        summary_local,
        summary_en,
        reply,
        unlock = null,
        almost_eligible: almostEligible = [],
      } = response.data || {};

      if (messageText) {
        // Follow-ups arrive as structured data and are written out here, in
        // the language the interface is using.
        const text = formatReply(reply, t, language) || summary_local || summary_en || '';
        return { kind: 'message', botText: text };
      }

      const summary = summary_local || summary_en || '';
      return {
        kind: 'results',
        schemes,
        summary,
        unlock,
        almostEligible,
        offline: false,
        botText: summary,
      };
    }

    // The server's own error text is English and technical; keep it in the
    // console and answer from the dataset instead of showing it.
    log.error('Chat error:', { status: response?.status });
    return dataset('messages.errorBody');
  } catch (error) {
    log.error('API Error:', safeErrorDetails(error));
    return dataset(error?.response ? 'messages.errorBody' : 'messages.offlineBody');
  }
};
