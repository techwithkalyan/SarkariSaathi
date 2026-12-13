// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { SchemeCard } from './SchemeCard';

const scheme = {
  name_en: 'Example scheme',
  description_en: 'Support for eligible households.',
  state_list: ['all'],
  match_band: 'strong',
  match_facts: [
    { rule: 'income_none' },
    { rule: 'age_none' },
    { rule: 'occupation_all' },
    { rule: 'state_all' },
    { rule: 'land' },
    { rule: 'gender', genders: ['female'] },
  ],
  apply_link: 'https://pmkisan.gov.in',
};

const renderCard = (schemeData = scheme) =>
  render(
    <I18nextProvider i18n={i18n}>
      <SchemeCard scheme={schemeData} />
    </I18nextProvider>,
  );

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('en');
});

describe('SchemeCard', () => {
  it('shows every rule explanation and links to the reviewed official portal', async () => {
    await i18n.changeLanguage('en');
    renderCard();

    expect(screen.getByText('no income ceiling')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByRole('link', { name: 'pmkisan.gov.in' })).toHaveAttribute(
      'href',
      'https://pmkisan.gov.in/',
    );
    expect(screen.getByText(/Rules last checked November 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Source: myScheme & official department portals/)).toBeInTheDocument();
    expect(screen.getByText('Why it may fit your answers')).toBeInTheDocument();
  });

  it('does not expose a non-web application URL as a portal', async () => {
    await i18n.changeLanguage('en');
    const { container } = renderCard({ ...scheme, apply_link: 'javascript:alert(1)' });

    expect(screen.getByText('Portal not listed')).toBeInTheDocument();
    expect(container.querySelector('a')).toBeNull();
  });

  it('explains when a gender-specific requirement could not be checked', async () => {
    await i18n.changeLanguage('en');
    renderCard({
      ...scheme,
      match_band: 'likely',
      match_facts: [{ rule: 'gender_unverified' }],
    });

    expect(screen.getByText('gender requirement could not be checked')).toBeInTheDocument();
  });

  it('shows the listed application route and makes unknown fees and timelines explicit', async () => {
    await i18n.changeLanguage('en');
    renderCard({
      ...scheme,
      application_mode: 'offline',
      steps_to_apply: [{
        step: 1,
        action_en: 'Visit the listed local office.',
        link: 'https://example.gov/apply',
      }],
    });

    fireEvent.click(screen.getByRole('button', { name: /How to apply/ }));

    expect(screen.getByText('Listed route: In-person route')).toBeInTheDocument();
    expect(screen.getByText(/fee or processing time not listed/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '(open link)' })).toHaveAttribute(
      'href',
      'https://example.gov/apply',
    );
  });

  it('shows published office, fee, timing and opening-date details without inventing missing values', async () => {
    await i18n.changeLanguage('en');
    renderCard({
      ...scheme,
      application_office: 'Local bank branch',
      application_fee: 0,
      processing_time: '15 working days',
      application_opens_at: '2026-12-15T00:00:00Z',
    });

    fireEvent.click(screen.getByRole('button', { name: /How to apply/ }));

    expect(screen.getByText('Local bank branch')).toBeInTheDocument();
    expect(screen.getByText('No application fee')).toBeInTheDocument();
    expect(screen.getByText('15 working days')).toBeInTheDocument();
    expect(screen.getByText(/15 December 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/fees and processing times are not listed/i)).not.toBeInTheDocument();
  });
});
