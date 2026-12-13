import { describe, expect, it } from 'vitest';
import { documentGuidance } from './documentGuidance';

describe('document guidance', () => {
  it('suggests a relevant authority and a known state service channel', () => {
    expect(documentGuidance('Income Certificate', 'Tamil Nadu')).toEqual({
      key: 'checklist.issuerCertificate',
      stateService: 'e-Sevai',
    });
  });

  it('does not guess where uncommon documents are issued', () => {
    expect(documentGuidance('Project Report', 'Bihar')).toEqual({
      key: 'checklist.issuerGeneral',
      stateService: '',
    });
  });

  it('does not route Aadhaar or bank documents through state certificate services', () => {
    expect(documentGuidance('Aadhaar', 'Tamil Nadu').stateService).toBe('');
    expect(documentGuidance('Bank Account', 'Tamil Nadu').stateService).toBe('');
  });
});
