import { z } from 'zod';
import { OCCUPATION_VALUES } from '../constants/occupations';
import { AGE_BANDS } from '../constants/ageBands';

export const profileSchema = z.object({
  age: z.enum(AGE_BANDS, {
    errorMap: () => ({ message: 'Please select an age range' }),
  }),
  monthly_income: z.union([z.string(), z.number()])
    .transform(v => String(v).trim())
    .refine(val => val !== '', { message: 'Monthly income is required' })
    .refine((val) => {
      const amount = val.replace(/^₹\s*/, '');
      return /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})$/.test(amount);
    }, { message: 'Income must contain numbers only' })
    .transform(val => val.replace(/^₹\s*/, '').replace(/,/g, '')),
  state: z.string().min(2, { message: 'Please enter a valid state name' }),
  occupation: z.enum(OCCUPATION_VALUES, {
    errorMap: () => ({ message: 'Please select your occupation' }),
  }),
  gender: z.enum(['Female', 'Male', 'Other'], {
    errorMap: () => ({ message: 'Please select your gender' }),
  }),
  has_land: z.boolean({ required_error: 'Please select yes or no', invalid_type_error: 'Please select yes or no' }).nullable().refine(val => val !== null, { message: 'Please select yes or no' }),
  land_size_acres: z.preprocess(
    (val) => (val === '' || val === null || val === undefined) ? undefined : Number(val),
    z.number().min(0).optional()
  ),
}).superRefine((data, ctx) => {
  if (data.has_land && data.land_size_acres === undefined) {
    ctx.addIssue({
      path: ['land_size_acres'],
      code: z.ZodIssueCode.custom,
      message: 'Please specify land size',
    });
  }
});
