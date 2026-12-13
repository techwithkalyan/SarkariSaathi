import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, RotateCcw, PencilLine, Mic, ArrowUp, ClipboardList } from 'lucide-react';
import ChatWindow from '../components/chat/ChatWindow';
import AlmostEligibleSection from '../components/shared/AlmostEligibleSection';
import BenefitsCalculator from '../components/shared/BenefitsCalculator';
import { Button } from '../components/shared/Button';
import { useAppStore } from '../store';
import { useCheck } from '../hooks/useCheck';
import { isProfileComplete } from '../utils/profile';
import { occupationLabel } from '../constants/occupations';
import { genderLabel } from '../constants/genders';
import { LANGUAGES } from '../constants/languages';
import { formatUnlock } from '../utils/unlockText';

// Composer grows to this many pixels, then scrolls (single source of truth)
const MAX_COMPOSER_HEIGHT = 152;

/** Square icon button: toolbar actions. */
const IconButton = ({ label, onClick, className = '', children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className={`tap-target w-8 h-8 min-w-8 min-h-8 rounded-pill flex items-center justify-center text-slate-500 hover:text-ink hover:bg-surface transition-colors ${className}`}
  >
    {children}
  </button>
);

/** /results — the match set, the conversation and the checklist entry point. */
const Results = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const {
    messages,
    isTyping,
    matchedSchemes,
    unlock,
    nearMisses = [],
    offline,
    profile: primaryProfile,
    resultProfile,
    resultApplicant,
    activeApplicant,
    addMessage,
    clearMessages,
    clearResults,
  } = useAppStore();
  const { runCheck } = useCheck();
  const profile = resultProfile || activeApplicant?.profile || primaryProfile;
  const applicant = resultApplicant || activeApplicant;

  const [inputValue, setInputValue] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const textareaRef = useRef(null);
  const scrollRef = useRef(null);
  const autoRan = useRef(false);

  const ready = isProfileComplete(profile);
  const unlockText = formatUnlock(unlock, t, i18n.language);

  // A direct visit to /results (bookmark, refresh) reruns the check once from
  // the saved profile instead of showing an empty page.
  useEffect(() => {
    if (autoRan.current || !ready || messages.length > 0) return;
    autoRan.current = true;
    runCheck(null);
  }, [ready, messages.length, runCheck]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return undefined;

    recognitionRef.current = new SpeechRecognition();
    recognitionRef.current.continuous = false;
    recognitionRef.current.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInputValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setIsListening(false);
    };
    recognitionRef.current.onerror = () => setIsListening(false);
    recognitionRef.current.onend = () => setIsListening(false);
  }, []);

  // Grow the composer with its content, up to a ceiling
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_COMPOSER_HEIGHT)}px`;
  }, [inputValue]);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      window.alert(t('results.voiceUnsupported'));
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    recognitionRef.current.lang =
      LANGUAGES.find((language) => language.code === i18n.language)?.speech || 'hi-IN';
    recognitionRef.current.start();
    setIsListening(true);
  };

  const submitMessage = () => {
    const text = inputValue.trim();
    if (!text || isTyping) return;
    addMessage({ sender: 'user', text });
    setInputValue('');
    runCheck(text);
  };

  const restart = () => {
    if (!window.confirm(t('results.restartConfirm'))) return;
    clearMessages();
    clearResults();
    autoRan.current = true;
    runCheck(null);
  };

  const profileChips = [
    applicant?.label,
    profile.age,
    profile.state,
    profile.occupation && occupationLabel(profile.occupation, i18n.language),
    profile.gender && genderLabel(profile.gender, i18n.language),
    profile.has_land
      ? t('checklist.acres', { count: profile.land_size_acres || 0 })
      : t('checklist.landless'),
  ].filter(Boolean);

  return (
    <div className="w-full flex-1 flex flex-col min-h-0 bg-canvas">
      {/* Conversation toolbar */}
      <div className="w-full border-b border-line bg-white no-print">
        <div className="container max-w-3xl h-14 flex items-center gap-2">
          <Link
            to="/"
            aria-label={t('common.back')}
            className="tap-target shrink-0 w-8 h-8 rounded-pill flex items-center justify-center text-slate-500 hover:text-ink hover:bg-surface transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </Link>

          <div className="min-w-0 flex-1 flex items-baseline gap-2.5">
            <h1 className="shrink-0 font-display text-base font-bold tracking-tight whitespace-nowrap">
              {t('results.title')}
            </h1>
            {profileChips.length > 0 && (
              <span
                className="min-w-0 truncate text-xs text-slate-500"
                title={profileChips.join(' · ')}
              >
                {profileChips.join(' · ')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {matchedSchemes.length > 0 && (
              <Link
                to="/checklist"
                aria-label={t('results.checklist')}
                title={t('results.checklist')}
                className="tap-target w-8 h-8 min-w-8 min-h-8 rounded-pill flex items-center justify-center text-slate-500 hover:text-ink hover:bg-surface transition-colors"
              >
                <ClipboardList className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
            <IconButton
              label={t('results.editAnswers')}
              onClick={() => navigate(applicant?.id ? `/check?member=${encodeURIComponent(applicant.id)}` : '/check')}
            >
              <PencilLine className="w-4 h-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t('results.restart')} onClick={restart}>
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </IconButton>
          </div>
        </div>
      </div>

      {(offline || unlockText) && (
        <div className="container max-w-3xl pt-3 no-print">
          <p className="text-xs text-slate-500 mb-0">
            {offline && (
              <span className="font-semibold text-slate-600">{t('offline.badge')}</span>
            )}
            {offline && unlockText && ' · '}
            {unlockText}
          </p>
        </div>
      )}

      <AlmostEligibleSection schemes={nearMisses} />
      <BenefitsCalculator matchedSchemes={matchedSchemes} profile={profile} />

      {!ready && messages.length === 0 ? (
        <div className="container max-w-3xl py-16 text-center">
          <h2 className="font-display text-2xl font-bold mb-2">{t('results.emptyTitle')}</h2>
          <p className="text-slate-600 mb-6 max-w-md mx-auto">
            {t('results.emptyBody')}
          </p>
          <Button onClick={() => navigate('/check')} variant="primary">
            {t('results.startCheck')} →
          </Button>
        </div>
      ) : (
        <>
          <div ref={scrollRef} className="flex-1 overflow-y-auto min-h-0">
            <ChatWindow
              messages={messages}
              isTyping={isTyping}
              onSelectPrompt={(promptText) => {
                if (isTyping) return;
                addMessage({ sender: 'user', text: promptText });
                runCheck(promptText);
              }}
              scrollRef={scrollRef}
            />
          </div>

          {/* Floating composer */}
          <div className="shrink-0 w-full safe-area-bottom no-print">
            <div className="container max-w-3xl pt-1">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  submitMessage();
                }}
              >
                <div className="flex items-center gap-1 bg-white border border-line-strong rounded-pill shadow-card focus-within:border-ink transition-colors overflow-hidden">
                  <label htmlFor="chat-input" className="sr-only">{t('results.composerLabel')}</label>
                  <textarea
                    id="chat-input"
                    ref={textareaRef}
                    rows={1}
                    value={inputValue}
                    onChange={(event) => setInputValue(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        submitMessage();
                      }
                    }}
                    placeholder={isListening ? t('results.composerListening') : t('results.composerPlaceholder')}
                    className="flex-1 resize-none bg-transparent border-0 rounded-pill focus:shadow-none no-scrollbar text-base leading-relaxed text-ink placeholder:text-slate-500 px-4 py-3 min-h-[48px] overflow-y-auto focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={toggleListening}
                    aria-label={t('results.voiceInput')}
                    title={isListening ? t('messages.stop') : t('results.voiceInput')}
                    className={`tap-target shrink-0 m-1.5 w-9 h-9 min-h-9 rounded-pill flex items-center justify-center transition-colors ${
                      isListening ? 'bg-rose-600 text-white' : 'text-slate-500 hover:text-ink hover:bg-surface'
                    }`}
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="submit"
                    disabled={isTyping || !inputValue.trim()}
                    aria-label={t('results.send')}
                    className="tap-target shrink-0 m-1.5 w-9 h-9 min-h-9 rounded-pill bg-ink text-white flex items-center justify-center hover:bg-slate-800 disabled:opacity-25 disabled:hover:bg-ink transition-colors"
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Results;
