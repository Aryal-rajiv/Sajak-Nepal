import { z } from 'zod';
import { ACCOUNT_STATUSES, ORGANIZATION_CATEGORIES, ORGANIZATION_DECISIONS, ORGANIZATION_STATUSES } from './constants.ts';
import { DISTRICT_NAMES } from './districts.ts';
import { ORGANIZATION_ROLES, ROLES } from './permissions.ts';

/*
 * Validation messages are translation keys ("validation.*"), so the client can
 * show the same message in English or Nepali whether it came from the browser
 * or from the API.
 */

const text = (max: number, min = 1) =>
  z
    .string({ error: 'validation.required' })
    .trim()
    .min(min, min === 1 ? 'validation.required' : 'validation.tooShort')
    .max(max, 'validation.tooLong');

export const emailSchema = z
  .string({ error: 'validation.required' })
  .trim()
  .toLowerCase()
  .max(254, 'validation.tooLong')
  .pipe(z.email('validation.email'));

/** Accepts a 10-digit Nepali mobile number or any international number; stores E.164. */
export const mobileSchema = z
  .string({ error: 'validation.required' })
  .transform((value) => value.replace(/[\s()-]/g, ''))
  .transform((value) => (/^9[678]\d{8}$/.test(value) ? `+977${value}` : value))
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'validation.phone'));

/** Organizations may also use landlines, e.g. 01-4200105. */
export const officePhoneSchema = z
  .string({ error: 'validation.required' })
  .transform((value) => value.replace(/[\s()-]/g, ''))
  .transform((value) => {
    if (/^9[678]\d{8}$/.test(value)) return `+977${value}`;
    if (/^0\d{8,9}$/.test(value)) return `+977${value.slice(1)}`;
    return value;
  })
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'validation.phone'));

export const passwordSchema = z
  .string({ error: 'validation.required' })
  .min(10, 'validation.passwordShort')
  .max(128, 'validation.tooLong');

export const districtSchema = z
  .string({ error: 'validation.required' })
  .refine((value) => DISTRICT_NAMES.includes(value), 'validation.district');

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'validation.invalid');

// --- Authentication ---------------------------------------------------------

export const registerSchema = z.strictObject({
  fullName: text(120, 2),
  email: emailSchema,
  phone: mobileSchema,
  password: passwordSchema,
  district: districtSchema,
  municipality: text(120),
  acceptedTerms: z.literal(true, { error: 'validation.terms' }),
});
export type RegisterInput = z.output<typeof registerSchema>;

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string({ error: 'validation.required' }).min(1, 'validation.required').max(128, 'validation.tooLong'),
});
export type LoginInput = z.output<typeof loginSchema>;

export const forgotPasswordSchema = z.strictObject({ email: emailSchema });

export const emailTokenSchema = z.strictObject({ token: z.string().min(20, 'validation.invalid').max(200, 'validation.invalid') });

export const resetPasswordSchema = emailTokenSchema.extend({ password: passwordSchema });

// --- Organizations ----------------------------------------------------------

export const organizationSchema = z.strictObject({
  name: text(200, 2),
  category: z.enum(ORGANIZATION_CATEGORIES, { error: 'validation.required' }),
  registrationNumber: text(100),
  address: text(300),
  district: districtSchema,
  municipality: text(120),
  operatingDistricts: z.array(districtSchema).min(1, 'validation.required').max(77),
  contactEmail: emailSchema,
  contactPhone: officePhoneSchema,
});
export type OrganizationInput = z.output<typeof organizationSchema>;

export const organizationUpdateSchema = organizationSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'validation.required');
export type OrganizationUpdate = z.output<typeof organizationUpdateSchema>;

export const organizationDecisionSchema = z
  .strictObject({
    decision: z.enum(ORGANIZATION_DECISIONS),
    reason: z.string().trim().max(1000, 'validation.tooLong').optional(),
  })
  .refine((value) => value.decision === 'verify' || !!value.reason, {
    path: ['reason'],
    message: 'validation.required',
  });
export type OrganizationDecisionInput = z.output<typeof organizationDecisionSchema>;

// --- Users (administration) -------------------------------------------------

export const assignRoleSchema = z
  .strictObject({
    role: z.enum(ROLES),
    organizationId: objectIdSchema.optional(),
  })
  .refine((value) => !ORGANIZATION_ROLES.includes(value.role) || !!value.organizationId, {
    path: ['organizationId'],
    message: 'validation.required',
  });
export type AssignRoleInput = z.output<typeof assignRoleSchema>;

export const accountStatusSchema = z.strictObject({
  status: z.enum(ACCOUNT_STATUSES),
  reason: text(1000),
});
export type AccountStatusInput = z.output<typeof accountStatusSchema>;

// --- Listing ----------------------------------------------------------------

const pagination = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
const search = z.string().trim().max(100).optional();

export const organizationListSchema = z.object({
  ...pagination,
  search,
  status: z.enum(ORGANIZATION_STATUSES).optional(),
  category: z.enum(ORGANIZATION_CATEGORIES).optional(),
  district: districtSchema.optional(),
});
export type OrganizationListQuery = z.output<typeof organizationListSchema>;

export const userListSchema = z.object({
  ...pagination,
  search,
  role: z.enum(ROLES).optional(),
  status: z.enum(ACCOUNT_STATUSES).optional(),
});
export type UserListQuery = z.output<typeof userListSchema>;

export const auditListSchema = z.object({
  ...pagination,
  action: z.string().trim().max(100).optional(),
  actorId: objectIdSchema.optional(),
  resourceId: objectIdSchema.optional(),
});
export type AuditListQuery = z.output<typeof auditListSchema>;
