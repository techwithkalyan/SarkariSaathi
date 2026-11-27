import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Volume2, Square, AlertTriangle } from 'lucide-react';

const SPEECH_LOCALES = {
  en: 'en-IN', hi: 'hi-IN', te: 'te-IN', ta: 'ta-IN', kn: 'kn-IN',
  ml: 'ml-IN', bn: 'bn-IN', gu: 'gu-IN', mr: 'mr-IN',
};

/* The AI replies arrive as light Markdown (`**bold**`, `- bullets`). Render it
   as plain React nodes so users never see raw asterisks. */
const renderInline = (text, keyPrefix) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={`${keyPrefix}-b${i}`} className="font-semibold text-slate-900">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={`${keyPrefix}-t${i}`}>{part}</React.Fragment>
    )
  );
};

const FormattedText = ({ text }) => {
  const lines = String(text).split('\n');
  const blocks = [];
  let bullets = [];

  const flushBullets = () => {
    if (!bullets.length) return;
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="list-none space-y-2 my-3">
        {bullets}
      </ul>
    );
    bullets = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    const bullet = trimmed.match(/^[-*•]\s+(.*)$/);

    if (bullet) {
      bullets.push(
        <li key={`li-${idx}`} className="flex gap-2.5 items-start">
          <span className="mt-2 w-1 h-1 rounded-pill bg-slate-400 shrink-0" aria-hidden="true" />
          <span>{renderInline(bullet[1], `li-${idx}`)}</span>
        </li>
      );
      return;
    }

    flushBullets();

    if (!trimmed) {
      blocks.push(<div key={`sp-${idx}`} className="h-2" />);
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="mb-2.5 last:mb-0">
        {renderInline(trimmed, `p-${idx}`)}
      </p>
    );
  });

  flushBullets();
  return <>{blocks}</>;
};

export const UserMessage = ({ message }) => {
  const { t } = useTranslation();
  return (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.2 }}
    className="flex justify-end w-full mb-8"
  >
    <div className="max-w-[85%] sm:max-w-[75%]">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 text-right mb-1.5">
        {t('messages.you')}
      </p>
      <div className="bg-ink text-white px-4 py-2.5 text-base leading-relaxed select-text whitespace-pre-wrap rounded-xl">
        {message}
      </div>
    </div>
  </motion.div>
  );
};

export const BotMessage = ({ message, children }) => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const { t, i18n } = useTranslation();
  const canSpeak =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function';

  const toggleSpeech = () => {
    if (!canSpeak) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const textToSpeak = typeof message === 'string' ? message : '';
      if (!textToSpeak) return;

      const utterance = new window.SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = SPEECH_LOCALES[i18n.language] || 'en-IN';
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    }
  };

  // Compare against the translated sentence itself so the warning card shows
  // in every language, not just the two it used to match by hand.
  const isOffline = typeof message === 'string' && message === t('messages.offlineBody');

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full mb-10"
    >
      {/* Attribution row */}
      <div className="flex items-center gap-2 mb-2.5">
        <span className="w-6 h-6 rounded-xl bg-ink flex items-center justify-center shrink-0">
          <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-ink">
          SarkariSaathi
        </span>
        <span className="text-xs uppercase tracking-wider text-slate-500">
          {t('messages.assistant')}
        </span>

        {canSpeak && (
          <button
            type="button"
            onClick={toggleSpeech}
            className="tap-target ml-auto flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-slate-500 hover:text-ink transition-colors px-1.5 py-1 min-h-[32px]"
            title={isSpeaking ? t('messages.stopReading') : t('messages.readAloud')}
          >
            {isSpeaking ? (
              <>
                <Square className="w-3 h-3 fill-rose-600 text-rose-600" />
                <span className="text-rose-600 font-bold">{t('messages.stop')}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t('messages.listen')}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Answer */}
      <div className="text-slate-700 text-base leading-relaxed select-text">
        {isOffline ? (
          <div className="border border-amber-200 bg-caution-soft rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <h4 className="font-bold text-sm text-amber-950 mb-1">{t('messages.offlineTitle')}</h4>
              <p className="text-sm text-amber-900 leading-relaxed m-0">{message}</p>
            </div>
          </div>
        ) : (
          <FormattedText text={typeof message === 'string' ? message : ''} />
        )}
      </div>

      {children}
    </motion.article>
  );
};

export const TypingIndicator = () => {
  const { t } = useTranslation();
  return (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    className="flex items-center gap-2.5 mb-8"
    role="status"
    aria-live="polite"
  >
    <span className="w-6 h-6 rounded-xl bg-ink flex items-center justify-center shrink-0">
      <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    </span>
    <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-slate-500">
      <span>{t('messages.matching')}</span>
      <span className="flex gap-1">
        <motion.span animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.1, repeat: Infinity }} className="w-1 h-1 rounded-pill bg-ink inline-block" />
        <motion.span animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.1, repeat: Infinity, delay: 0.15 }} className="w-1 h-1 rounded-pill bg-ink inline-block" />
        <motion.span animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.1, repeat: Infinity, delay: 0.3 }} className="w-1 h-1 rounded-pill bg-ink inline-block" />
      </span>
    </div>
  </motion.div>
  );
};
