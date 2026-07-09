// Transactional email via Resend, with a console fallback so every auth flow
// works in development without a key: the action link prints to the terminal.
import "server-only";

import { Resend } from "resend";

import { env } from "@/lib/env";

let client: Resend | null | undefined;

function getResend(): Resend | null {
  if (client === undefined) {
    client = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
  }
  return client;
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  /** Plain-text body — always contains the action URL */
  text: string;
}

// Failures are logged, never thrown: an email hiccup must not break sign-up.
export async function sendEmail(message: EmailMessage): Promise<void> {
  const resend = getResend();

  if (!resend) {
    console.log(
      `\n[email:console-fallback] to=${message.to}\n  subject: ${message.subject}\n  ${message.text.replace(/\n/g, "\n  ")}\n`
    );
    return;
  }

  try {
    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
    if (error) {
      console.error("[email] resend rejected:", error.message);
    }
  } catch (err) {
    console.error("[email] send failed:", err);
  }
}
