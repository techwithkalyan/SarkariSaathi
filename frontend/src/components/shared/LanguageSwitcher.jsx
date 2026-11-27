import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Languages } from 'lucide-react';
import { LANGUAGES } from '../../constants/languages';

const LanguageSwitcher = () => {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem('SARKARI_SAATHI_LANG', lng);
    setIsOpen(false);
  };

  // Close on outside click or Esc key
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('touchstart', handleOutsideClick);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const currentLang = LANGUAGES.find((lang) => lang.code === i18n.language) || LANGUAGES[0];

  return (
    <div className="relative z-50" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls="language-menu"
        aria-label={t('common.selectLanguage')}
        className="h-9 px-2.5 rounded-xl border border-line bg-white text-ink text-sm font-semibold flex items-center gap-1.5 hover:bg-surface transition-colors"
      >
        <Languages className="w-4 h-4 text-slate-500" aria-hidden="true" />
        <span>{currentLang.code.toUpperCase()}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            id="language-menu"
            role="menu"
            aria-label={t('common.selectLanguage')}
            className="absolute right-0 mt-2 w-44 bg-white border border-line rounded-xl shadow-overlay overflow-hidden z-50 py-1"
          >
            {LANGUAGES.map((lang) => {
              const isSelected = i18n.language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => changeLanguage(lang.code)}
                  className={`w-full text-left px-3.5 py-2.5 font-body text-sm border-b border-line last:border-b-0 transition-colors flex justify-between items-center ${
                    isSelected ? 'bg-surface font-semibold' : 'hover:bg-surface'
                  }`}
                >
                  <span className="flex flex-col">
                    <span>{lang.label}</span>
                    <span className="text-xs text-slate-500">{lang.sub}</span>
                  </span>
                  {isSelected && <span className="text-eligible text-xs font-bold">✓</span>}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LanguageSwitcher;
