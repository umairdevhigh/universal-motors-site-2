import nodemailer from 'nodemailer';

type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export async function sendTransactionalEmail(email: TransactionalEmail): Promise<boolean> {
  const user = process.env.GMAIL_SMTP_USER;
  const appPassword = process.env.GMAIL_SMTP_APP_PASSWORD;
  const from = process.env.GMAIL_SMTP_FROM_EMAIL || user;
  if (!user || !appPassword || !from) return false;

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: { user, pass: appPassword }
    });
    const result = await transporter.sendMail({
      from: { name: 'Universal Motors', address: from },
      to: email.to,
      subject: email.subject,
      text: email.text,
      ...(email.html ? { html: email.html } : {})
    });
    return result.accepted.length > 0 && result.rejected.length === 0;
  } catch (error) {
    console.error('[email] Gmail SMTP delivery failed:', error instanceof Error ? error.message : 'unknown error');
    return false;
  }
}
