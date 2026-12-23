// The emails Dialed sends: a sign-in code, an invitation, word of a new password, and word
// that a friend sent a coffee.
import { CODE_MINUTES, INVITATION_DAYS } from './accounts.ts';

export type Mailer = {
  code(to: string, code: string): Promise<void>;
  /** `from` is the address of whoever is inviting; `link` opens the invitation. */
  invitation(to: string, from: string, link: string): Promise<void>;
  newPassword(to: string, news: PasswordNews): Promise<void>;
  /** `from` is the friend's name; `site` is where Dialed is. */
  coffee(to: string, from: string, site: string): Promise<void>;
};

/** `when` is in words, where the person is; `isFirst` when they had no password before. */
export type PasswordNews = { isFirst: boolean; when: string; site: string };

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

export function newPasswordEmail(to: string, { isFirst, when, site }: PasswordNews): Message {
  const subject = isFirst ? 'Your Dialed password is set' : 'Your Dialed password was changed';
  const what = isFirst ? `A password for ${to} was chosen` : `The password for ${to} was changed`;
  const news = `${what} on ${when}, and every other device was signed out.`;
  const advice = `If that was you, there's nothing to do. If it wasn't, sign in with a code at ${site} and choose a new one.`;
  return {
    subject,
    text: `${news}\n\n${advice}\n`,
    html: `<p>${forHtml(news)}</p><p>${forHtml(advice)}</p>`,
  };
}

/** Says who, and leaves what it is to be found in Dialed. */
export function coffeeEmail(from: string, site: string): Message {
  const news = `${from} sent you a coffee. It's waiting for you in Dialed.`;
  return {
    subject: `${from} sent you a coffee`,
    text: `${news}\n\nSee what it is:\n${site}/\n`,
    html: `<p>${forHtml(news)}</p><p style="font-size:18px"><a href="${forHtml(site)}/"><strong>See what it is</strong></a></p>`,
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
    newPassword: (to, news) => send(to, newPasswordEmail(to, news)),
    coffee: (to, by, site) => send(to, coffeeEmail(by, site)),
  };
}

/** Why an email did not go, for the log. Its message can repeat the address; its code cannot. */
export const whyNot = (err: unknown): string => (err as { code?: string })?.code ?? 'no reason given';
