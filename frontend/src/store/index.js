import { create } from 'zustand';
import { storage } from '../services/storage';

const createEmptyProfile = () => ({
  age: '',
  monthly_income: '',
  state: '',
  occupation: '',
  gender: '',
  family_size: 1,
  has_land: false,
  land_size_acres: 0,
});

const createSessionId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    bytes.forEach((_, index) => {
      bytes[index] = Math.floor(Math.random() * 256);
    });
  }
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
};

// Ensure a session UUID exists
let sessionUUID = storage.getUserSession();
if (!sessionUUID) {
  sessionUUID = createSessionId();
}
if (sessionUUID && storage.getUserSession() !== sessionUUID) {
  storage.saveUserSession(sessionUUID);
}

export const useAppStore = create((set, get) => ({
  sessionId: sessionUUID,
  
  // Profile State
  profile: storage.getDraftProfile() || createEmptyProfile(),
  rememberProfile: storage.getRememberProfile(),
  householdMembers: storage.getHouseholdMembers(),
  activeApplicant: storage.getActiveApplicant(),
  resultProfile: null,
  resultApplicant: null,
  documentReadiness: storage.getDocumentReadiness(),
  
  // Latest eligibility result. Kept separately from the chat so /results and
  // /checklist can be opened, refreshed and printed without re-querying.
  matchedSchemes: [],
  resultSummary: '',
  // { rule, count, ... } for the one condition that would add the most schemes
  unlock: null,
  nearMisses: [],
  offline: false,

  setResults: ({
    schemes = [],
    summary = '',
    unlock = null,
    nearMisses = [],
    offline = false,
    profile = null,
    applicant = null,
  }) => set({
    matchedSchemes: schemes,
    resultSummary: summary,
    unlock,
    nearMisses,
    offline,
    resultProfile: profile,
    resultApplicant: applicant,
  }),

  clearResults: () => set({
    matchedSchemes: [],
    resultSummary: '',
    unlock: null,
    nearMisses: [],
    offline: false,
    resultProfile: null,
    resultApplicant: null,
  }),

  updateProfile: (updates) => {
    set((state) => {
      const newProfile = { ...state.profile, ...updates };
      storage.saveDraftProfile(newProfile, state.rememberProfile);
      return { profile: newProfile };
    });
  },

  setRememberProfile: (rememberProfile) => {
    storage.setRememberProfile(rememberProfile, get().profile);
    set({ rememberProfile });
  },

  clearProfile: () => {
    storage.clearDraftProfile();
    set({ profile: createEmptyProfile() });
  },

  addHouseholdMember: (member) => {
    set((state) => {
      const householdMembers = [...state.householdMembers, member];
      storage.saveHouseholdMembers(householdMembers);
      return { householdMembers };
    });
  },

  updateHouseholdMember: (id, updates) => {
    set((state) => {
      const householdMembers = state.householdMembers.map((member) =>
        member.id === id ? { ...member, ...updates } : member,
      );
      storage.saveHouseholdMembers(householdMembers);
      return { householdMembers };
    });
  },

  removeHouseholdMember: (id) => {
    set((state) => {
      const householdMembers = state.householdMembers.filter((member) => member.id !== id);
      const documentReadiness = { ...state.documentReadiness };
      delete documentReadiness[id];
      storage.saveDocumentReadiness(documentReadiness);
      storage.saveHouseholdMembers(householdMembers);
      if (state.activeApplicant?.id === id) storage.saveActiveApplicant(null);
      return {
        householdMembers,
        documentReadiness,
        ...(state.activeApplicant?.id === id ? { activeApplicant: null } : {}),
        ...(state.activeApplicant?.id === id ? {
          matchedSchemes: [],
          resultSummary: '',
          unlock: null,
          nearMisses: [],
          offline: false,
          resultProfile: null,
          resultApplicant: null,
          messages: [],
        } : {}),
      };
    });
  },

  setActiveApplicant: (applicant) => {
    storage.saveActiveApplicant(applicant);
    set({ activeApplicant: applicant });
  },

  setDocumentReady: (applicantId, document, ready) => {
    set((state) => {
      const key = applicantId || 'primary';
      const documents = new Set(
        Array.isArray(state.documentReadiness[key]) ? state.documentReadiness[key] : [],
      );
      if (ready) documents.add(document);
      else documents.delete(document);
      const documentReadiness = {
        ...state.documentReadiness,
        [key]: [...documents],
      };
      storage.saveDocumentReadiness(documentReadiness);
      return { documentReadiness };
    });
  },

  clearSavedData: async () => {
    await storage.clearSavedData();
    const sessionId = createSessionId();
    storage.saveUserSession(sessionId);
    set({
      sessionId,
      profile: createEmptyProfile(),
      rememberProfile: false,
      householdMembers: [],
      activeApplicant: null,
      resultProfile: null,
      resultApplicant: null,
      documentReadiness: {},
      matchedSchemes: [],
      resultSummary: '',
      unlock: null,
      nearMisses: [],
      offline: false,
      messages: [],
      isTyping: false,
    });
  },

  // Chat State
  messages: [],
  isTyping: false,

  setMessages: (messages) => {
    set({ messages });
    storage.saveChatHistory(get().sessionId, messages);
  },

  clearMessages: () => {
    set({ messages: [] });
    storage.saveChatHistory(get().sessionId, []);
  },

  addMessage: (message) => {
    set((state) => {
      const newMessages = [...state.messages, message];
      storage.saveChatHistory(state.sessionId, newMessages);
      return { messages: newMessages };
    });
  },

  setTyping: (isTyping) => set({ isTyping }),

  loadChatHistory: async () => {
    const history = await storage.getChatHistory(get().sessionId);
    if (history) {
      set({ messages: history });
    }
  }
}));
