// A passkey made of code: what a phone does when it adds a passkey or signs in with one.
// It signs whatever it is told to, so tests can also send answers an honest phone never
// would.
import { createHash, createSign, generateKeyPairSync, randomBytes } from 'node:crypto';
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';
import { isoCBOR } from '@simplewebauthn/server/helpers';

const sha256 = (data: string | Uint8Array) => createHash('sha256').update(data).digest();
const b64 = (data: Uint8Array | string) => Buffer.from(data).toString('base64url');

type Ask = { challenge: string };
type Lie = { origin?: string; hostname?: string; verified?: boolean };

export function softPasskey(origin: string) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const id = randomBytes(16);
  let counter = 0;

  const authData = (lie: Lie, attested?: Uint8Array) => {
    counter += 1;
    const count = Buffer.alloc(4);
    count.writeUInt32BE(counter);
    const present = 0x01;
    const verified = lie.verified === false ? 0 : 0x04;
    const flags = Buffer.from([present | verified | (attested ? 0x40 : 0)]);
    const host = lie.hostname ?? new URL(origin).hostname;
    return Buffer.concat([sha256(host), flags, count, attested ?? Buffer.alloc(0)]);
  };
  const clientData = (type: string, ask: Ask, lie: Lie) =>
    Buffer.from(
      JSON.stringify({ type, challenge: ask.challenge, origin: lie.origin ?? origin, crossOrigin: false }),
    );

  return {
    id: b64(id),
    register(ask: Ask, lie: Lie = {}): RegistrationResponseJSON {
      const jwk = publicKey.export({ format: 'jwk' });
      const cose = isoCBOR.encode(
        new Map<number, number | Uint8Array<ArrayBuffer>>([
          [1, 2],
          [3, -7],
          [-1, 1],
          [-2, new Uint8Array(Buffer.from(jwk.x ?? '', 'base64url'))],
          [-3, new Uint8Array(Buffer.from(jwk.y ?? '', 'base64url'))],
        ]),
      );
      const attested = Buffer.concat([Buffer.alloc(16), Buffer.from([0, id.length]), id, cose]);
      const attestationObject = isoCBOR.encode(
        new Map<string, unknown>([
          ['fmt', 'none'],
          ['attStmt', new Map()],
          ['authData', new Uint8Array(authData(lie, attested))],
        ]) as never,
      );
      return {
        id: b64(id),
        rawId: b64(id),
        type: 'public-key',
        clientExtensionResults: {},
        response: {
          clientDataJSON: b64(clientData('webauthn.create', ask, lie)),
          attestationObject: b64(attestationObject),
          transports: ['internal'],
        },
      };
    },
    signIn(ask: Ask, lie: Lie = {}): AuthenticationResponseJSON {
      const data = authData(lie);
      const client = clientData('webauthn.get', ask, lie);
      const signature = createSign('SHA256')
        .update(Buffer.concat([data, sha256(client)]))
        .sign(privateKey);
      return {
        id: b64(id),
        rawId: b64(id),
        type: 'public-key',
        clientExtensionResults: {},
        response: {
          clientDataJSON: b64(client),
          authenticatorData: b64(data),
          signature: b64(signature),
        },
      };
    },
  };
}
