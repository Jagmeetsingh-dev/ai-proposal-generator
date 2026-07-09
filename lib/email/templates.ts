// Branded transactional email templates: one table-based, inline-styled
// layout (email clients ignore stylesheets) in the app's warm palette.
import "server-only";

import { env } from "@/lib/env";
import { sendEmail } from "@/lib/email/index";

function appUrl(path: string): string {
  return `${env.NEXT_PUBLIC_APP_URL}${path}`;
}

function layout(opts: {
  heading: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  footnote: string;
}): string {
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background-color:#faf8f4;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#faf8f4;padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background-color:#fffdf9;border:1px solid #e8e2d6;border-radius:16px;padding:36px;">
        <tr><td style="font-size:15px;font-weight:600;color:#3d3833;padding-bottom:24px;">Proposal Generator</td></tr>
        <tr><td style="font-size:20px;font-weight:600;color:#3d3833;padding-bottom:12px;">${opts.heading}</td></tr>
        <tr><td style="font-size:14px;line-height:1.6;color:#6b645c;padding-bottom:28px;">${opts.body}</td></tr>
        <tr><td>
          <a href="${opts.ctaUrl}" style="display:inline-block;background-color:#2e6fd8;color:#ffffff;font-size:14px;font-weight:500;text-decoration:none;padding:11px 22px;border-radius:10px;">${opts.ctaLabel}</a>
        </td></tr>
        <tr><td style="font-size:12px;line-height:1.6;color:#a09889;padding-top:28px;">${opts.footnote}<br/>If the button doesn't work, paste this link into your browser:<br/><span style="word-break:break-all;color:#6b645c;">${opts.ctaUrl}</span></td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function sendVerificationEmail(
  email: string,
  token: string,
  redirect?: string
): Promise<void> {
  const url = appUrl(
    `/api/auth/verify-email?token=${encodeURIComponent(token)}${redirect ? `&redirect=${encodeURIComponent(redirect)}` : ""}`
  );
  await sendEmail({
    to: email,
    subject: "Verify your email",
    text: `Confirm your email address to activate your account.\nVerify: ${url}\nThis link expires in 24 hours.`,
    html: layout({
      heading: "Verify your email",
      body: "Confirm your email address to activate your account and start creating documents.",
      ctaLabel: "Verify email",
      ctaUrl: url,
      footnote: "This link expires in 24 hours. If you didn't create an account, you can ignore this email.",
    }),
  });
}

export async function sendMagicLinkEmail(
  email: string,
  token: string,
  redirect?: string
): Promise<void> {
  const url = appUrl(
    `/api/auth/magic-link/verify?token=${encodeURIComponent(token)}${redirect ? `&redirect=${encodeURIComponent(redirect)}` : ""}`
  );
  await sendEmail({
    to: email,
    subject: "Your sign-in link",
    text: `Sign in with one click.\nSign in: ${url}\nThis link expires in 15 minutes.`,
    html: layout({
      heading: "Sign in to your workspace",
      body: "Click the button below to sign in — no password needed.",
      ctaLabel: "Sign in",
      ctaUrl: url,
      footnote: "This link expires in 15 minutes and can be used once. If you didn't request it, you can ignore this email.",
    }),
  });
}

export async function sendPasswordResetEmail(
  email: string,
  token: string
): Promise<void> {
  const url = appUrl(`/reset-password/${encodeURIComponent(token)}`);
  await sendEmail({
    to: email,
    subject: "Reset your password",
    text: `Set a new password for your account.\nReset: ${url}\nThis link expires in 1 hour.`,
    html: layout({
      heading: "Reset your password",
      body: "Someone (hopefully you) asked to reset the password for this account. Click below to choose a new one.",
      ctaLabel: "Reset password",
      ctaUrl: url,
      footnote: "This link expires in 1 hour. If you didn't request a reset, your password is unchanged and you can ignore this email.",
    }),
  });
}

export async function sendInvitationEmail(
  email: string,
  opts: { orgName: string; inviterEmail: string; role: string; token: string }
): Promise<void> {
  const url = appUrl(`/invite/${encodeURIComponent(opts.token)}`);
  const roleLabel = opts.role.replace(/^org:/, "");
  await sendEmail({
    to: email,
    subject: `You're invited to ${opts.orgName}`,
    text: `${opts.inviterEmail} invited you to join ${opts.orgName} as ${roleLabel}.\nAccept: ${url}\nThis invitation expires in 7 days.`,
    html: layout({
      heading: `Join ${opts.orgName}`,
      body: `${opts.inviterEmail} invited you to collaborate in <strong>${opts.orgName}</strong> as <strong>${roleLabel}</strong>.`,
      ctaLabel: "Accept invitation",
      ctaUrl: url,
      footnote: "This invitation expires in 7 days. If you weren't expecting it, you can ignore this email.",
    }),
  });
}
