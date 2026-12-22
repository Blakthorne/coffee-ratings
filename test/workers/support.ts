// What the runtime tests share: the two kinds of object, and a browser signed in as
// someone, talking to the real Worker.
import { createExecutionContext, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import type { AccountsObject } from '../../src/accounts/object.ts';
import worker from '../../src/worker.ts';

export const ORIGIN = 'https://coffee.example.com';

export const accounts = () => exports.Accounts.getByName('accounts');
export const diary = (id: number) => exports.Diary.getByName(String(id));

/** Hands the Worker a request, as Cloudflare would. */
export const fetchWorker = (request: Request) =>
  worker.fetch(request as Request<unknown, IncomingRequestCfProperties>, env, createExecutionContext());

/** Sends a request to the Worker as a browser holding this session would. */
export function as(token: string | null) {
  const send = (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (token) headers.set('Cookie', `__Host-dialed_session=${token}`);
    if (init.method) headers.set('Origin', ORIGIN);
    return fetchWorker(new Request(ORIGIN + path, { redirect: 'manual', ...init, headers }));
  };
  const post = (path: string, fields: Record<string, string>) =>
    send(path, { method: 'POST', body: new URLSearchParams(fields) });
  return { send, post };
}

/** Signs someone in without the email, and gives the session's token. */
export const startSession = (personId: number) =>
  runInDurableObject(accounts(), (object: AccountsObject) =>
    // biome-ignore lint/complexity/useLiteralKeys: reaches past `private`, which only tests may
    object['accounts'].startSession(personId, 'A test', 'America/New_York'),
  );

export const signedIn = async (personId: number) => as(await startSession(personId));
