// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import ProfileForm from './ProfileForm';

afterEach(async () => {
  cleanup();
  localStorage.removeItem('SARKARI_SAATHI_LANG');
  await i18n.changeLanguage('en');
});

const advanceWizard = async () => {
  const progress = screen.getByRole('progressbar');
  const nextStep = Number(progress.getAttribute('aria-valuenow')) + 1;
  fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
  await waitFor(() => {
    expect(progress).toHaveAttribute('aria-valuenow', String(nextStep));
  });
  await new Promise((resolve) => setTimeout(resolve, 175));
};

const renderAtStateStep = async () => {
  render(
    <I18nextProvider i18n={i18n}>
      <ProfileForm
        onSubmit={() => {}}
        initialData={{
          age: '18-25',
          monthly_income: '15000',
          state: '',
          occupation: '',
          gender: '',
          has_land: null,
          land_size_acres: '',
        }}
      />
    </I18nextProvider>,
  );

  await advanceWizard();
  await advanceWizard();
  return screen.findByRole('combobox', { name: 'Which state do you reside in?' });
};

describe('ProfileForm accessibility', () => {
  it('moves focus between questions and connects validation errors to the field', async () => {
    await i18n.changeLanguage('en');
    render(
      <I18nextProvider i18n={i18n}>
        <ProfileForm
          onSubmit={() => {}}
          initialData={{
            age: '18-25',
            monthly_income: '',
            state: '',
            occupation: '',
            gender: '',
            has_land: null,
            land_size_acres: '',
          }}
        />
      </I18nextProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    const incomeHeading = await screen.findByRole('heading', {
      name: 'What is your family’s monthly income?',
    });
    await waitFor(() => expect(incomeHeading).toHaveFocus());
    expect(screen.getByText('Step 2 of 7')).toHaveAttribute('aria-live', 'polite');

    const incomeInput = await screen.findByRole('textbox', {
      name: 'What is your family’s monthly income?',
    });
    expect(incomeInput).toHaveAttribute('inputmode', 'numeric');

    await new Promise((resolve) => setTimeout(resolve, 175));
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await waitFor(() => {
      expect(incomeInput).toHaveAttribute('aria-invalid', 'true');
      expect(incomeInput).toHaveAccessibleDescription('Enter your monthly income in numbers');
      expect(incomeInput).toHaveFocus();
    });

    fireEvent.click(screen.getByRole('button', { name: '← Back' }));
    const ageHeading = await screen.findByRole('heading', { name: 'What is your age group?' });
    await waitFor(() => expect(ageHeading).toHaveFocus());
    expect(screen.getByText('Step 1 of 7')).toHaveAttribute('aria-live', 'polite');
  });

  it('focuses the choice group when a required selection is missing', async () => {
    await i18n.changeLanguage('en');
    render(
      <I18nextProvider i18n={i18n}>
        <ProfileForm onSubmit={() => {}} />
      </I18nextProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    const firstAgeOption = screen.getByRole('button', { name: '0-5' });
    await waitFor(() => expect(firstAgeOption).toHaveFocus());
    expect(screen.getByRole('alert')).toHaveTextContent('Please select an age range');
  });

  it('supports keyboard navigation and selection in the state combobox', async () => {
    await i18n.changeLanguage('en');
    render(
      <I18nextProvider i18n={i18n}>
        <ProfileForm
          onSubmit={() => {}}
          initialData={{
            age: '18-25',
            monthly_income: '15000',
            state: '',
            occupation: '',
            gender: '',
            has_land: null,
            land_size_acres: '',
          }}
        />
      </I18nextProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await screen.findByRole('heading', { name: 'What is your family’s monthly income?' });
    await new Promise((resolve) => setTimeout(resolve, 175));
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));

    const stateInput = await screen.findByRole('combobox', {
      name: 'Which state do you reside in?',
    });
    fireEvent.change(stateInput, { target: { value: 'a' } });
    expect(stateInput).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option').length).toBeGreaterThan(1);

    fireEvent.keyDown(stateInput, { key: 'ArrowDown' });
    expect(stateInput).toHaveAttribute('aria-activedescendant', 'state-option-0');
    fireEvent.keyDown(stateInput, { key: 'ArrowDown' });
    expect(stateInput).toHaveAttribute('aria-activedescendant', 'state-option-1');
    fireEvent.keyDown(stateInput, { key: 'ArrowUp' });
    expect(stateInput).toHaveAttribute('aria-activedescendant', 'state-option-0');

    fireEvent.keyDown(stateInput, { key: 'Escape' });
    expect(stateInput).toHaveAttribute('aria-expanded', 'false');
    fireEvent.keyDown(stateInput, { key: 'ArrowDown' });
    fireEvent.keyDown(stateInput, { key: 'Enter' });

    expect(stateInput).toHaveValue('Andaman and Nicobar Islands');
    expect(stateInput).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Step 3 of 7')).toBeInTheDocument();
  });

  it('reviews answers, allows editing, and submits only after confirmation', async () => {
    await i18n.changeLanguage('en');
    const onSubmit = vi.fn();
    render(
      <I18nextProvider i18n={i18n}>
        <ProfileForm
          onSubmit={onSubmit}
          initialData={{
            age: '18-25',
            monthly_income: '₹1,50,000',
            state: 'Maharashtra',
            occupation: 'farmer',
            gender: 'Female',
            has_land: false,
            land_size_acres: '',
          }}
        />
      </I18nextProvider>,
    );

    for (let step = 0; step < 6; step += 1) {
      await advanceWizard();
    }

    expect(await screen.findByRole('heading', { name: 'Review your answers' })).toBeInTheDocument();
    expect(screen.getByText('Step 7 of 7')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('₹1,50,000')).toBeInTheDocument();
    expect(screen.getByText('Maharashtra')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Monthly income (₹)' }));
    const incomeInput = await screen.findByRole('textbox', {
      name: 'What is your family’s monthly income?',
    });
    expect(incomeInput).toHaveValue('₹1,50,000');

    for (let step = 0; step < 5; step += 1) {
      await advanceWizard();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Find My Schemes →' }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
      expect(onSubmit.mock.calls[0][0]).toMatchObject({ monthly_income: '150000' });
    });
  });

  it('includes conditional land details in the answer review', async () => {
    await i18n.changeLanguage('en');
    render(
      <I18nextProvider i18n={i18n}>
        <ProfileForm
          onSubmit={() => {}}
          initialData={{
            age: '18-25',
            monthly_income: '15000',
            state: 'Maharashtra',
            occupation: 'farmer',
            gender: 'Female',
            has_land: true,
            land_size_acres: 2.5,
          }}
        />
      </I18nextProvider>,
    );

    for (let step = 0; step < 7; step += 1) {
      await advanceWizard();
    }

    expect(await screen.findByRole('heading', { name: 'Review your answers' })).toBeInTheDocument();
    expect(screen.getByText('Land size (in acres)')).toBeInTheDocument();
    expect(screen.getByText('2.5 acres')).toBeInTheDocument();
    expect(screen.getByText('Step 8 of 8')).toBeInTheDocument();
  });

  it('suggests a language without changing it until the user chooses', async () => {
    await i18n.changeLanguage('en');
    const stateInput = await renderAtStateStep();
    fireEvent.change(stateInput, { target: { value: 'Andhra' } });
    fireEvent.keyDown(stateInput, { key: 'ArrowDown' });
    fireEvent.keyDown(stateInput, { key: 'Enter' });

    expect(await screen.findByText('Would you like to switch to తెలుగు?')).toBeInTheDocument();
    expect(i18n.language).toBe('en');

    fireEvent.click(screen.getByRole('button', { name: 'Keep current language' }));
    expect(screen.queryByText('Would you like to switch to తెలుగు?')).not.toBeInTheDocument();
    expect(i18n.language).toBe('en');
  });

  it('changes language only after confirming the state-based suggestion', async () => {
    await i18n.changeLanguage('en');
    const stateInput = await renderAtStateStep();
    fireEvent.change(stateInput, { target: { value: 'Andhra' } });
    fireEvent.keyDown(stateInput, { key: 'ArrowDown' });
    fireEvent.keyDown(stateInput, { key: 'Enter' });

    await screen.findByText('Would you like to switch to తెలుగు?');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to తెలుగు' }));

    await waitFor(() => expect(i18n.language).toBe('te'));
    expect(localStorage.getItem('SARKARI_SAATHI_LANG')).toBe('te');
  });
});
