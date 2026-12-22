type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

type Smtp2GoResponse = {
  data?: { email_response?: { succeeded?: number; failed?: number; failures?: string[] } };
  email_response?: { succeeded?: number; failed?: number; failures?: string[] };
};

export async function sendTransactionalEmail(email: TransactionalEmail): Promise<boolean> {
  const apiKey = process.env.SMTP2GO_API_KEY;
  const from = process.env.SMTP2GO_FROM_EMAIL;
  if (!apiKey || !from) return false;

  try {
    const response = await fetch('https://api.smtp2go.com/v3/email/send', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'X-Smtp2go-Api-Key': apiKey
      },
      body: JSON.stringify({
        sender: `Universal Motors <${from}>`,
        to: [email.to],
        subject: email.subject,
        text_body: email.text,
        ...(email.html ? { html_body: email.html } : {}),
        fastaccept: true
      }),
      cache: 'no-store'
    });

    const result = await response.json() as Smtp2GoResponse;
    const delivery = result.data?.email_response || result.email_response;
    return response.ok && (delivery?.failed ?? 0) === 0 && (delivery?.succeeded ?? 0) > 0;
  } catch (error) {
    console.error('[email] transactional delivery failed:', error instanceof Error ? error.message : 'unknown error');
    return false;
  }
}
