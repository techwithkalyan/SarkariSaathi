import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { sendChatMessage } from '../services/api';
import { resolveCheck } from '../lib/checkRunner';

// A page that auto-runs a check mounts twice under React StrictMode, so the
// profile-only request is shared until it settles instead of being sent twice.
let inFlightCheck = null;

/**
 * Runs one eligibility check (or a follow-up question) and keeps the newest
 * match set in the store, so /results and /checklist can read it without
 * asking the server again. Returns an error message, or null on success.
 *
 * Where the answer comes from (API, or the bundled dataset when the network is
 * gone) is decided in `resolveCheck`, which is where that decision is tested.
 */
export const useCheck = () => {
  const { i18n } = useTranslation();
  const profile = useAppStore((state) => state.profile);
  const addMessage = useAppStore((state) => state.addMessage);
  const setTyping = useAppStore((state) => state.setTyping);
  const setResults = useAppStore((state) => state.setResults);

  const runCheck = useCallback(
    async (messageText = null, overrideProfile = null) => {
      const currentProfile = overrideProfile || profile;

      const execute = async () => {
        setTyping(true);

        try {
          const outcome = await resolveCheck({
            profile: currentProfile,
            messageText,
            language: i18n.language,
            t: i18n.t.bind(i18n),
            isOnline: typeof navigator === 'undefined' || navigator.onLine !== false,
            send: () =>
              sendChatMessage({
                user_id: 'user-123',
                language: i18n.language,
                profile: currentProfile,
                message: messageText,
              }),
          });

          if (outcome.kind === 'results') {
            setResults({
              schemes: outcome.schemes,
              summary: outcome.summary,
              unlock: outcome.unlock,
              offline: outcome.offline,
            });
            addMessage({
              sender: 'bot',
              text: outcome.botText,
              schemes: outcome.schemes,
              isFirstMessage: true,
            });
          } else {
            addMessage({ sender: 'bot', text: outcome.botText });
          }

          return outcome.kind === 'failed' ? outcome.botText : null;
        } catch (error) {
          console.error('Check failed:', error);
          const text = i18n.t('messages.errorBody');
          addMessage({ sender: 'bot', text });
          return text;
        } finally {
          setTyping(false);
        }
      };

      if (messageText) return execute();

      if (inFlightCheck) return inFlightCheck;
      inFlightCheck = execute().finally(() => {
        inFlightCheck = null;
      });
      return inFlightCheck;
    },
    [profile, i18n, addMessage, setTyping, setResults]
  );

  return { runCheck };
};
