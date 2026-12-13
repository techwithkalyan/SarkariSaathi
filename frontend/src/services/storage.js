import { openDB } from 'idb';

const DB_NAME = 'sarkari_saathi_db';
const DB_VERSION = 1;
const STORE_NAME = 'chat_history';
const REMEMBER_PROFILE_KEY = 'SARKARI_SAATHI_REMEMBER_PROFILE';

// Initialize IndexedDB
const initDB = async () => {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    },
  });
};

export const storage = {
  // --- IndexedDB for heavy lifting (Chat/Schemes) ---
  
  async saveChatHistory(sessionId, messages) {
    try {
      const db = await initDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      await store.put({ 
        id: sessionId, 
        messages, 
        updatedAt: Date.now() 
      });
      await tx.done;
    } catch (e) {
      console.error('Failed to save chat history to IDB', e);
    }
  },

  async getChatHistory(sessionId) {
    try {
      const db = await initDB();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const data = await store.get(sessionId);
      return data ? data.messages : null;
    } catch (e) {
      console.error('Failed to get chat history from IDB', e);
      return null;
    }
  },

  async clearOldChatHistory(daysToKeep = 7) {
    try {
      const db = await initDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      let cursor = await store.openCursor();
      const threshold = Date.now() - (daysToKeep * 24 * 60 * 60 * 1000);
      
      while (cursor) {
        if (cursor.value.updatedAt < threshold) {
          await cursor.delete();
        }
        cursor = await cursor.continue();
      }
      await tx.done;
    } catch (e) {
      console.error('Failed to cleanup old IDB data', e);
    }
  },

  async clearSavedData() {
    const db = await initDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    await tx.objectStore(STORE_NAME).clear();
    await tx.done;
    this.clearDraftProfile();
    [
      'SARKARI_SAATHI_HOUSEHOLD',
      'SARKARI_SAATHI_ACTIVE_APPLICANT',
      'SARKARI_SAATHI_DOCUMENT_READINESS',
      REMEMBER_PROFILE_KEY,
      'SARKARI_SAATHI_REMINDER_CONSENT',
      'SARKARI_SAATHI_REMINDER_SEEN',
      'SARKARI_SAATHI_OPENINGS_SEEN',
    ].forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem('SARKARI_SAATHI_SESSION');
  },

  // --- LocalStorage for preferences & drafts ---

  saveDraftProfile(profile, remember = this.getRememberProfile()) {
    localStorage.setItem('SARKARI_SAATHI_DRAFT_PROFILE', JSON.stringify({
      data: profile,
      timestamp: Date.now(),
      remember,
    }));
  },

  getRememberProfile() {
    return localStorage.getItem(REMEMBER_PROFILE_KEY) === 'true';
  },

  setRememberProfile(remember, profile) {
    if (remember) localStorage.setItem(REMEMBER_PROFILE_KEY, 'true');
    else localStorage.removeItem(REMEMBER_PROFILE_KEY);
    if (profile) this.saveDraftProfile(profile, remember);
  },

  getDraftProfile() {
    const raw = localStorage.getItem('SARKARI_SAATHI_DRAFT_PROFILE');
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      // Expire after 24 hours
      const isExpired = parsed.remember !== true
        && (Date.now() - parsed.timestamp) > 24 * 60 * 60 * 1000;
      if (isExpired) {
        this.clearDraftProfile();
        return null;
      }
      return parsed.data;
    } catch (e) {
      return null;
    }
  },

  clearDraftProfile() {
    localStorage.removeItem('SARKARI_SAATHI_DRAFT_PROFILE');
  },

  saveHouseholdMembers(members) {
    localStorage.setItem('SARKARI_SAATHI_HOUSEHOLD', JSON.stringify(members));
  },

  getHouseholdMembers() {
    try {
      const members = JSON.parse(localStorage.getItem('SARKARI_SAATHI_HOUSEHOLD') || '[]');
      return Array.isArray(members) ? members : [];
    } catch {
      return [];
    }
  },

  saveActiveApplicant(applicant) {
    if (applicant) {
      localStorage.setItem('SARKARI_SAATHI_ACTIVE_APPLICANT', JSON.stringify(applicant));
    } else {
      localStorage.removeItem('SARKARI_SAATHI_ACTIVE_APPLICANT');
    }
  },

  getActiveApplicant() {
    try {
      const applicant = JSON.parse(localStorage.getItem('SARKARI_SAATHI_ACTIVE_APPLICANT') || 'null');
      return applicant && typeof applicant === 'object' && typeof applicant.id === 'string'
        ? applicant
        : null;
    } catch {
      return null;
    }
  },

  saveDocumentReadiness(readiness) {
    localStorage.setItem('SARKARI_SAATHI_DOCUMENT_READINESS', JSON.stringify(readiness));
  },

  getDocumentReadiness() {
    try {
      const readiness = JSON.parse(localStorage.getItem('SARKARI_SAATHI_DOCUMENT_READINESS') || '{}');
      if (!readiness || typeof readiness !== 'object' || Array.isArray(readiness)) return {};
      return Object.fromEntries(
        Object.entries(readiness).filter(([, documents]) => Array.isArray(documents)),
      );
    } catch {
      return {};
    }
  },

  saveUserSession(uuid) {
    localStorage.setItem('SARKARI_SAATHI_SESSION', uuid);
  },

  getUserSession() {
    return localStorage.getItem('SARKARI_SAATHI_SESSION');
  }
};
