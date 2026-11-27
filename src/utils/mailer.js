const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

const toRecipients = (to) =>
  (Array.isArray(to) ? to : [to]).map((email) => ({ email }));

/**
 * @param {Object} options
 * @param {string|string[]} options.to       One address or a list
 * @param {string} options.subject
 * @param {string} options.html
 * @param {string} [options.replyTo]         Replies go here instead of the sender address
 */
async function sendEmail({ to, subject, html, replyTo }) {
  const { BREVO_API_KEY, EMAIL_FROM, EMAIL_FROM_NAME } = process.env;

  // Lets you run the app locally without email configured
  if (!BREVO_API_KEY || !EMAIL_FROM) {
    console.warn(
      `Email not configured (BREVO_API_KEY / EMAIL_FROM). Skipped: "${subject}"`,
    );
    return;
  }

  const res = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: EMAIL_FROM_NAME || "CleanFlow Africa",
        email: EMAIL_FROM,
      },
      to: toRecipients(to),
      subject,
      htmlContent: html,
      ...(replyTo && { replyTo: { email: replyTo } }),
    }),
    signal: AbortSignal.timeout(10000), // don't hang forever if Brevo is slow
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Brevo responded ${res.status}: ${detail}`);
  }
}

module.exports = { sendEmail };
