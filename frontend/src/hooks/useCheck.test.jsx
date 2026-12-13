// @vitest-environment jsdom
import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { sendChatMessage } from '../services/api';
import { useAppStore } from '../store';
import { useCheck } from './useCheck';

vi.mock('../services/api', () => ({ sendChatMessage: vi.fn() }));
vi.mock('../store', () => ({ useAppStore: vi.fn() }));

const sessionId = 'session-from-store';
const storeState = {
  profile: {},
  sessionId,
  addMessage: vi.fn(),
  setTyping: vi.fn(),
  setResults: vi.fn(),
};

const wrapper = ({ children }) => (
  <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
);

describe('useCheck', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.mockImplementation((selector) => selector(storeState));
    sendChatMessage.mockResolvedValue({
      status: 'success',
      data: { schemes: [], summary_en: 'No matches', summary_local: 'No matches' },
    });
  });

  it('uses the browser session ID as the chat user ID', async () => {
    const { result } = renderHook(() => useCheck(), { wrapper });

    await act(async () => {
      await result.current.runCheck(null, { age: '18-25' });
    });

    expect(sendChatMessage).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: sessionId }),
    );
  });
});
