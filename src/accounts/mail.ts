// The two emails Dialed sends: a sign-in code, and an invitation.
import { CODE_MINUTES, INVITATION_DAYS } from './accounts.ts';

export type Mailer = {
  code(to: string, code: string): Promise<void>;
  /** `from` is the address of whoever is inviting; `link` opens the invitation. */
  invitation(to: string, from: string, link: string): Promise<void>;
};

type Message = { subject: string; text: string; html: string };

const forHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function codeEmail(code: string): Message {
  const line = `Type it in where you asked for it. It works for ${CODE_MINUTES} minutes.`;
  const ignore = "If you didn't ask to sign in to Dialed, you can leave this one alone.";
  return {
    // The code comes first so a phone can show it, and offer it, from the notification.
    subject: `${code} is your Dialed code`,
    text: `${code} is your Dialed code.\n\n${line}\n\n${ignore}\n`,
    html: `<p style="font-size:28px;letter-spacing:4px"><strong>${code}</strong></p><p>${line}</p><p>${ignore}</p>`,
  };
}

export function invitationEmail(from: string, link: string): Message {
  const site = new URL(link).origin;
  const hello = `${from} has invited you to Dialed, a private log for the coffee you drink. What you log is yours alone.`;
  const later = `The link works once, for ${INVITATION_DAYS} days. After that, sign in at ${site} with this email address.`;
  return {
    subject: "You're invited to Dialed",
    text: `${hello}\n\nOpen your invitation:\n${link}\n\n${later}\n`,
    html: `<p>${forHtml(hello)}</p><p style="font-size:18px"><a href="${forHtml(link)}"><strong>Open your invitation</strong></a></p><p>${forHtml(later)}</p>`,
  };
}

/** Sends through Cloudflare's own email service, from an address on Dialed's domain. */
export function cloudflareMail(email: SendEmail, from: string): Mailer {
  const send = async (to: string, message: Message) => {
    await email.send({ from: { email: from, name: 'Dialed' }, to, ...message });
  };
  return {
    code: (to, code) => send(to, codeEmail(code)),
    invitation: (to, by, link) => send(to, invitationEmail(by, link)),
  };
}

/** Why an email did not go, for the log. Its message can repeat the address; its code cannot. */
export const whyNot = (err: unknown): string => (err as { code?: string })?.code ?? 'no reason given';
