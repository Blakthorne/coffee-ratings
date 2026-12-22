// What the rest of Dialed may ask of accounts. The Accounts object answers these from its
// own database; a person's diary calls them for the pages in Settings.
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';

/** The person behind a request, once their session has been checked. */
export type Who = {
  personId: number;
  email: string;
  isOwner: boolean;
  /** The time zone of the device they last signed in on. */
  timeZone: string | null;
  /** This session's token hash. */
  session: string;
};

export type SessionInfo = { tokenHash: string; label: string | null; lastSeenAt: string };
export type PasskeyInfo = { id: string; label: string; createdAt: string; lastUsedAt: string | null };
export type PersonInfo = {
  id: number;
  email: string;
  isOwner: boolean;
  /** When they were first added to the list. */
  createdAt: string;
  lastSeenAt: string | null;
};
/** What became of an invitation. 'not sent' means they are on the list but no email went. */
export type Invited = { personId: number; result: 'sent' | 'not sent' | 'already' };

/** The site a passkey belongs to: the address in the browser, read from the request. */
export type Site = { origin: string; hostname: string };

export type AccountsApi = {
  sessionsOf(personId: number): Promise<SessionInfo[]>;
  endSession(personId: number, tokenHash: string): Promise<void>;
  endOtherSessions(personId: number, keep: string): Promise<void>;

  passkeysOf(personId: number): Promise<PasskeyInfo[]>;
  passkeyToAdd(personId: number, site: Site): Promise<PublicKeyCredentialCreationOptionsJSON>;
  addPasskey(
    personId: number,
    site: Site,
    response: RegistrationResponseJSON,
    label: string,
  ): Promise<boolean>;
  removePasskey(personId: number, id: string): Promise<void>;

  /** These four are the owner's alone, checked here whatever the page did. */
  people(byPersonId: number): Promise<PersonInfo[]>;
  invite(byPersonId: number, email: string, site: Site): Promise<Invited>;
  inviteAgain(byPersonId: number, personId: number, site: Site): Promise<Invited>;
  letGo(byPersonId: number, personId: number): Promise<void>;
};

export type { AuthenticationResponseJSON, PublicKeyCredentialRequestOptionsJSON, RegistrationResponseJSON };
