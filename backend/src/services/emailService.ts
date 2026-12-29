import { type Transporter, createTransport } from 'nodemailer';
import { env, isProduction } from '../config/env.ts';
import { logger } from '../config/logger.ts';

export interface Email {
  to: string;
  subject: string;
  text: string;
}

const transport: Transporter | undefined = env.SMTP_URL ? createTransport(env.SMTP_URL) : undefined;

/** Emails captured during tests. */
export const testOutbox: Email[] = [];

/**
 * Email is an external service, so a failure is logged and never breaks the
 * request that triggered it. Users can always ask for the message again.
 */
export async function sendEmail(email: Email): Promise<void> {
  if (env.NODE_ENV === 'test') {
    testOutbox.push(email);
    return;
  }
  if (!transport) {
    if (!isProduction) logger.info(`Email (SMTP_URL not set)\nTo: ${email.to}\nSubject: ${email.subject}\n\n${email.text}`);
    return;
  }
  try {
    await transport.sendMail({ from: env.EMAIL_FROM, ...email });
  } catch (error) {
    logger.error({ err: error, subject: email.subject }, 'Email could not be sent');
  }
}
