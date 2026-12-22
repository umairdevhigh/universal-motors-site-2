import nodemailer from 'nodemailer';

type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export async function sendTransactionalEmail(email: TransactionalEmail): Promise<boolean> {
  const user = process.env.BREVO_SMTP_LOGIN;
  const password = process.env.BREVO_SMTP_KEY;
  const from = process.env.BREVO_SMTP_FROM_EMAIL;
  const host = process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com';
  const port = Number(process.env.BREVO_SMTP_PORT || 587);

  if (!user || !password || !from) {
    console.warn('[email] Brevo SMTP is not configured; email was not sent.');
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass: password },
    });
    const result = await transporter.sendMail({
      from: { name: 'Universal Motors', address: from },
      to: email.to,
      subject: email.subject,
      text: email.text,
      ...(email.html ? { html: email.html } : {}),
    });
    return result.accepted.length > 0 && result.rejected.length === 0;
  } catch (error) {
    console.error('[email] Brevo SMTP delivery failed:', error instanceof Error ? error.message : 'unknown error');
    return false;
  }
}
