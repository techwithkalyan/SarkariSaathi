// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { useAppStore } from '../../store';
import HouseholdSection from './HouseholdSection';

describe('HouseholdSection', () => {
  beforeEach(async () => {
    localStorage.removeItem('SARKARI_SAATHI_HOUSEHOLD');
    useAppStore.setState({ householdMembers: [] });
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
  });

  it('saves a separate child profile and offers a profile-specific eligibility check', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <HouseholdSection
            householdProfile={{ state: 'Bihar', monthly_income: '15000', family_size: 4 }}
          />
        </MemoryRouter>
      </I18nextProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add a family member' }));
    const section = screen.getByRole('region', { name: 'Household members' });
    fireEvent.change(within(section).getByLabelText('Relationship'), { target: { value: 'child' } });
    fireEvent.change(within(section).getByLabelText('Age group'), { target: { value: '13-17' } });
    fireEvent.change(within(section).getByLabelText('Gender'), { target: { value: 'Female' } });
    fireEvent.change(within(section).getByLabelText('Occupation'), { target: { value: 'student' } });
    fireEvent.click(within(section).getByRole('button', { name: 'Save member' }));

    expect(useAppStore.getState().householdMembers[0]).toMatchObject({
      relation: 'child',
      profile: { age: '13-17', gender: 'Female', occupation: 'student' },
    });
    expect(screen.getByRole('link', { name: 'Check schemes' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/check\?member=/),
    );
  });
});
