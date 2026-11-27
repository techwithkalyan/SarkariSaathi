import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { sendChatMessage } from '../services/api';
import { formatReply } from '../utils/replyText';

// A page that auto-runs a check mounts twice under React StrictMode, so the
// profile-only request is shared until it settles instead of being sent twice.
let inFlightCheck = null;

/**
 * Runs one eligibility check (or a follow-up question) and keeps the newest
 * match set in the store, so /results and /checklist can read it without
 * asking the server again. Returns an error message, or null on success.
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
          const response = await sendChatMessage({
            user_id: 'user-123',
            language: i18n.language,
            profile: currentProfile,
            message: messageText,
          });

          if (response.status === 'success') {
            const { schemes = [], summary_local, summary_en, reply } = response.data || {};

            if (messageText) {
              // Follow-ups are answered by the backend as structured data and
              // written out here, in the language the interface is using.
              const text = formatReply(reply, i18n.t.bind(i18n), i18n.language)
                || summary_local
                || summary_en
                || '';
              addMessage({ sender: 'bot', text });
            } else {
              const text = summary_local || summary_en || '';
              setResults({ schemes, summary: text });
              addMessage({ sender: 'bot', text, schemes, isFirstMessage: true });
            }
            return null;
          }

          // The server's own error text is English and technical; keep it in the
          // console and show one sentence in the language the interface uses.
          console.error('Chat error:', response.error_message);
          const errorText = i18n.t('messages.errorBody');
          addMessage({ sender: 'bot', text: errorText });
          return errorText;
        } catch (error) {
          console.error('API Error:', error);
          const offlineText = i18n.t('messages.offlineBody');
          addMessage({ sender: 'bot', text: offlineText });
          return offlineText;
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
    [profile, i18n.language, addMessage, setTyping, setResults]
  );

  return { runCheck };
};
