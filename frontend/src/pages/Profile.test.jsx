// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { storage } from '../services/storage';
import { useAppStore } from '../store';
import Profile from './Profile';

const renderProfile = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <Profile />
      </MemoryRouter>
    </I18nextProvider>,
  );

describe('Profile saved-data controls', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(storage, 'clearSavedData').mockResolvedValue(undefined);
    useAppStore.setState({
      profile: {
        age: '25-35',
        monthly_income: '5000',
        state: 'Bihar',
        occupation: 'student',
        gender: 'Female',
        family_size: 1,
        has_land: false,
        land_size_acres: 0,
      },
      householdMembers: [],
      activeApplicant: null,
      matchedSchemes: [{ scheme_id: 'scheme-1' }],
      resultSummary: 'A saved summary',
      unlock: { rule: 'income', count: 1 },
      offline: true,
      messages: [{ role: 'user', text: 'A saved message' }],
      isTyping: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('clears saved profile, history and results after confirmation', async () => {
    renderProfile();

    fireEvent.click(screen.getByRole('button', { name: 'Clear saved profile and chat data' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Saved profile and chat history cleared.',
    );
    expect(storage.clearSavedData).toHaveBeenCalledOnce();
    expect(useAppStore.getState()).toMatchObject({
      profile: {
        age: '',
        monthly_income: '',
        state: '',
        occupation: '',
        gender: '',
        family_size: 1,
        has_land: false,
        land_size_acres: 0,
      },
      matchedSchemes: [],
      resultSummary: '',
      unlock: null,
      offline: false,
      messages: [],
      isTyping: false,
    });
  });

  it('does not clear data when confirmation is declined', () => {
    window.confirm.mockReturnValue(false);
    renderProfile();

    fireEvent.click(screen.getByRole('button', { name: 'Clear saved profile and chat data' }));

    expect(storage.clearSavedData).not.toHaveBeenCalled();
    expect(useAppStore.getState().messages).toHaveLength(1);
  });
});
