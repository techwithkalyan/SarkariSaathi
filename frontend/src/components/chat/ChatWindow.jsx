import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store';
import { UserMessage, BotMessage, TypingIndicator } from './Messages';
import { SchemeCard } from '../profile/SchemeCard';
import { SCHEME_COUNT, formatReviewed } from '../../constants/dataset';
import { LANGUAGE_NAMES } from '../../constants/languages';

const SUGGESTIONS = [
  { key: 'results.suggestion1', icon: '📝' },
  { key: 'results.suggestion2', icon: '📂' },
  { key: 'results.suggestion3', icon: '🌾' },
  { key: 'results.suggestion4', icon: '💼' },
];

const ChatWindow = ({ messages, isTyping, onSelectPrompt, scrollRef }) => {
  const { t, i18n } = useTranslation();
  const { addMessage } = useAppStore();
  const [promptAnswered, setPromptAnswered] = useState(false);

  const getLanguageName = (code) => LANGUAGE_NAMES[code];

  const handleLanguageChoice = (lang) => {
    setPromptAnswered(true);
    localStorage.setItem('SARKARI_SAATHI_LANG', lang);
    if (lang === 'en') {
      i18n.changeLanguage('en');
      addMessage({ sender: 'bot', text: t('messages.switchedEnglish') });
    } else {
      addMessage({ sender: 'bot', text: t('messages.continuedLocal') });
    }
  };

  // Keep the newest turn in view; snap again once late reflow (fonts, details) settles
  useEffect(() => {
    const scroller = scrollRef?.current;
    if (!scroller) return;

    const toBottom = (behavior) =>
      scroller.scrollTo({ top: scroller.scrollHeight, behavior });

    const animate = setTimeout(() => toBottom('smooth'), 150);
    const settle = setTimeout(() => {
      const pending = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
      if (pending > 8) toBottom('auto');
    }, 800);

    return () => {
      clearTimeout(animate);
      clearTimeout(settle);
    };
  }, [messages, isTyping, scrollRef]);

  const showSuggestions = onSelectPrompt && messages.length <= 2 && !isTyping;

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-10">
      {messages.map((msg, index) => (
        <React.Fragment key={index}>
          {msg.sender === 'user' ? (
            <UserMessage message={msg.text} />
          ) : (
            <BotMessage message={msg.text}>
              {msg.schemes?.length > 0 && (
                <section className="mt-8">
                  <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2.5 mb-4">
                    <h3 className="font-display text-xl font-bold tracking-tight">
                      {t('messages.schemesHeading')}
                    </h3>
                    <span className="text-xs text-slate-500 shrink-0">
                      {t('results.matched', { count: msg.schemes.length })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 -mt-2 mb-4">
                    {t('results.rulesNote', {
                      count: SCHEME_COUNT,
                      date: formatReviewed(i18n.language),
                    })}
                  </p>
                  <div className="space-y-3">
                    {msg.schemes.map((scheme) => (
                      <SchemeCard key={scheme.scheme_id || scheme.name} scheme={scheme} />
                    ))}
                  </div>
                </section>
              )}

              {msg.isFirstMessage && i18n.language !== 'en' && !promptAnswered && (
                <div className="mt-5 border border-line bg-surface rounded-xl pl-4 pr-4 py-3.5">
                  <p className="font-semibold text-sm text-ink leading-snug mb-2.5">
                    {t('results.langPrompt', { language: getLanguageName(i18n.language) })}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleLanguageChoice(i18n.language)}
                      className="tap-target px-3.5 py-2 bg-ink text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors min-h-[38px]"
                    >
                      {t('results.keepLanguage', { language: getLanguageName(i18n.language) })}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLanguageChoice('en')}
                      className="tap-target px-3.5 py-2 bg-white text-ink text-sm font-semibold border border-line-strong rounded-xl hover:border-ink transition-colors min-h-[38px]"
                    >
                      {t('results.switchEnglish')}
                    </button>
                  </div>
                </div>
              )}
            </BotMessage>
          )}
        </React.Fragment>
      ))}

      {isTyping && <TypingIndicator />}

      {showSuggestions && (
        <div className="mt-8 border-t border-line pt-5">
          <h4 className="text-xs uppercase tracking-wider font-semibold text-slate-500 mb-3">
            {t('results.suggestionsLabel')}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SUGGESTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSelectPrompt(t(opt.key))}
                className="group flex items-center gap-3 p-3 border border-line rounded-xl hover:border-ink hover:bg-surface text-left transition-colors min-h-[48px]"
              >
                <span className="text-base shrink-0" aria-hidden="true">{opt.icon}</span>
                <span className="text-slate-700 group-hover:text-ink text-sm leading-snug">
                  {t(opt.key)}
                </span>
                <span className="ml-auto text-slate-400 group-hover:text-ink transition-colors" aria-hidden="true">→</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatWindow;
