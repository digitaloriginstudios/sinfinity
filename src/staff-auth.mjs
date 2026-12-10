import { createHmac, timingSafeEqual } from 'node:crypto';
import { sessionDigest } from './security.mjs';
import { databaseSessionValidator } from './session-repository.mjs';

export const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function decodeBase32(secret) {
  if (typeof secret !== 'string' || !/^[A-Z2-7]{32,128}$/i.test(secret)) {
    throw new Error('Staff authenticator secrets must be Base32 with at least 160 bits');
  }
  const bytes = [];
  let bits = 0;
  let buffer = 0;
  for (const character of secret.toUpperCase()) {
    buffer = (buffer << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 255);
    }
  }
  return Buffer.from(bytes);
}

function matchingCounter(secret, code, now) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30_000);
  for (const counter of [current, current - 1, current + 1]) {
    const movingFactor = Buffer.alloc(8);
    movingFactor.writeBigUInt64BE(BigInt(counter));
    const hash = createHmac('sha1', secret).update(movingFactor).digest();
    const offset = hash[hash.length - 1] & 15;
    const expected = String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
    if (timingSafeEqual(Buffer.from(code), Buffer.from(expected))) return counter;
  }
  return null;
}

export function staffAuth(db, secretsJson) {
  const config = JSON.parse(secretsJson ?? 'null');
  if (!config || Array.isArray(config) || typeof config !== 'object' || !Object.keys(config).length) {
    throw new Error('Staff authenticator enrollment is required');
  }

  const secrets = new Map();
  for (const [subject, secret] of Object.entries(config)) {
    if (!uuidPattern.test(subject) || secrets.has(subject.toLowerCase())) {
      throw new Error('Staff enrollment must use unique account subject IDs');
    }
    secrets.set(subject.toLowerCase(), decodeBase32(secret));
  }
  const session = databaseSessionValidator(db);
  const attempts = new Map();

  return {
    async identify(cookie) {
      const token = cookie?.match(/(?:^|;\s*)__Host-sinfinity-session=([a-f0-9]{64})(?:;|$)/)?.[1];
      const account = await session(token);
      if (!account || !secrets.has(account.subjectId)) return null;
      return { subjectId: account.subjectId, sessionDigest: sessionDigest(token) };
    },

    async hasStepUp(staff) {
      const result = await db.query(
        'SELECT 1 FROM staff_mfa WHERE subject_id=$1 AND session_digest=$2 AND verified_until > now()',
        [staff.subjectId, staff.sessionDigest],
      );
      return result.rows.length === 1;
    },

    async verify(staff, code, now = Date.now()) {
      let limit = attempts.get(staff.subjectId);
      if (!limit || now >= limit.expires) {
        limit = { count: 0, expires: now + 60_000 };
        attempts.set(staff.subjectId, limit);
      }
      if (limit.count >= 5) return 'limited';
      limit.count++;
      const counter = matchingCounter(secrets.get(staff.subjectId), code, now);
      if (counter === null) return 'invalid';
      const result = await db.query(`
        INSERT INTO staff_mfa (subject_id, last_counter, session_digest, verified_until)
        VALUES ($1, $2, $3, now() + interval '15 minutes')
        ON CONFLICT (subject_id) DO UPDATE
        SET last_counter=EXCLUDED.last_counter, session_digest=EXCLUDED.session_digest,
            verified_until=EXCLUDED.verified_until
        WHERE staff_mfa.last_counter < EXCLUDED.last_counter
        RETURNING subject_id`, [staff.subjectId, counter, staff.sessionDigest]);
      return result.rows.length === 1 ? 'verified' : 'invalid';
    },
  };
}
