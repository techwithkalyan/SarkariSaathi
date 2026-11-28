import { formatReply } from '../utils/replyText';
import { offlineAnswer } from './offlineAnswer';

/* Where one answer comes from.

   The API is tried first. If the browser is offline, the request throws, or the
   API answers with anything other than a success payload, the same check runs
   again against the bundled dataset on this device — the whole reason the app
   is usable with no signal. This lives outside the hook so that branch can be
   tested without a DOM. */

const datasetFallbackKey = (online, hadResponse) => {
  if (!online) return 'messages.offlineBody';
  return hadResponse ? 'messages.errorBody' : 'messages.offlineBody';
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
  let fallbackKey = datasetFallbackKey(isOnline, false);

  const fromDataset = async () => {
    try {
      const answer = await offlineAnswer(profile, { messageText, t });
      if (answer.followUp) return { kind: 'message', botText: answer.text };

      return {
        kind: 'results',
        schemes: answer.schemes,
        summary: answer.text,
        unlock: answer.unlock,
        offline: true,
        botText: answer.text,
      };
    } catch (error) {
      log.error('Offline match failed:', error);
      return { kind: 'failed', botText: t(fallbackKey) };
    }
  };

  // No point waiting out a request timeout when the browser already knows
  // there is no connection.
  if (!isOnline) return fromDataset();

  try {
    const response = await send();

    if (response?.status === 'success') {
      const { schemes = [], summary_local, summary_en, reply, unlock = null } = response.data || {};

      if (messageText) {
        // Follow-ups arrive as structured data and are written out here, in
        // the language the interface is using.
        const text = formatReply(reply, t, language) || summary_local || summary_en || '';
        return { kind: 'message', botText: text };
      }

      const summary = summary_local || summary_en || '';
      return { kind: 'results', schemes, summary, unlock, offline: false, botText: summary };
    }

    // The server's own error text is English and technical; keep it in the
    // console and answer from the dataset instead of showing it.
    log.error('Chat error:', response?.error_message);
    fallbackKey = datasetFallbackKey(true, true);
    return fromDataset();
  } catch (error) {
    log.error('API Error:', error);
    fallbackKey = datasetFallbackKey(true, Boolean(error?.response));
    return fromDataset();
  }
};
