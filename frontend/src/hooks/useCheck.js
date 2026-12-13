import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { sendChatMessage } from '../services/api';
import { resolveCheck } from '../lib/checkRunner';
import { notifyNewMatches, notifyUpcomingApplications } from '../services/reminders';

// A page that auto-runs a check mounts twice under React StrictMode, so the
// profile-only request is shared until it settles instead of being sent twice.
const inFlightChecks = new Map();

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
  const activeApplicant = useAppStore((state) => state.activeApplicant);
  const sessionId = useAppStore((state) => state.sessionId);
  const addMessage = useAppStore((state) => state.addMessage);
  const setTyping = useAppStore((state) => state.setTyping);
  const setResults = useAppStore((state) => state.setResults);

  const runCheck = useCallback(
    async (messageText = null, overrideProfile = null, overrideApplicant = undefined) => {
      const currentProfile = overrideProfile || activeApplicant?.profile || profile;
      const currentApplicant = overrideApplicant === undefined ? activeApplicant : overrideApplicant;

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
                user_id: sessionId,
                language: i18n.language,
                profile: currentProfile,
                message: messageText,
              }),
          });

          if (outcome.kind === 'results') {
            const applicantId = currentApplicant?.id || 'primary';
            notifyNewMatches(outcome.schemes, applicantId);
            notifyUpcomingApplications(outcome.schemes, applicantId);
            setResults({
              schemes: outcome.schemes,
              summary: outcome.summary,
              unlock: outcome.unlock,
              nearMisses: outcome.almostEligible,
              offline: outcome.offline,
              profile: currentProfile,
              applicant: currentApplicant || null,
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
          console.error('Check failed:', { name: error?.name });
          const text = i18n.t('messages.errorBody');
          addMessage({ sender: 'bot', text });
          return text;
        } finally {
          setTyping(false);
        }
      };

      if (messageText) return execute();

      const checkKey = JSON.stringify([currentProfile, i18n.language, currentApplicant?.id || null]);
      if (inFlightChecks.has(checkKey)) return inFlightChecks.get(checkKey);
      const checkPromise = execute().finally(() => {
        inFlightChecks.delete(checkKey);
      });
      inFlightChecks.set(checkKey, checkPromise);
      return checkPromise;
    },
    [profile, activeApplicant, sessionId, i18n, addMessage, setTyping, setResults]
  );

  return { runCheck };
};
