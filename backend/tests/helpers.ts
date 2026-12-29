import type { Role } from '@sajag/shared';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { User } from '../src/models/user.ts';
import { testOutbox } from '../src/services/emailService.ts';

export const PASSWORD = 'correct-horse-battery';
let counter = 0;

export const registration = (overrides: Record<string, unknown> = {}) => ({
  fullName: 'Test Person',
  email: `person${++counter}@example.org`,
  phone: '9841234567',
  password: PASSWORD,
  district: 'Chitwan',
  municipality: 'Bharatpur',
  acceptedTerms: true,
  ...overrides,
});

export const organization = (overrides: Record<string, unknown> = {}) => ({
  name: 'Test Rescue Group',
  category: 'rescue',
  registrationNumber: 'REG-1',
  address: 'Main Road 1',
  district: 'Chitwan',
  municipality: 'Bharatpur',
  operatingDistricts: ['Chitwan', 'Nawalpur'],
  contactEmail: 'office@example.org',
  contactPhone: '056-520100',
  ...overrides,
});

/** A new app has fresh rate-limit counters. */
export const api = () => request(createApp());

export async function signUp(role: Role = 'citizen', verified = true) {
  const input = registration();
  const res = await api().post('/api/v1/auth/register').send(input).expect(201);
  const id: string = res.body.data.user.id;
  await User.updateOne({ _id: id }, { role, ...(verified && { emailVerifiedAt: new Date() }) });
  return {
    id,
    email: input.email,
    auth: { Authorization: `Bearer ${res.body.data.accessToken}` },
    cookie: cookieFrom(res),
  };
}

export function cookieFrom(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.[0]?.split(';')[0] ?? '';
}

export function emailedToken(to: string): string {
  const email = testOutbox.findLast((message) => message.to === to);
  return /#(\S+)/.exec(email?.text ?? '')?.[1] ?? '';
}
