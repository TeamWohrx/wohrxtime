import { User } from '../types';

export const PRIMARY_ADMIN_ID = 'user-administrador';
export const PRIMARY_ADMIN_LEGAJO = 'administrador';
export const MARIO_USER_ID = 'user-mario';
export const MARIO_LOGIN_KEY = 'Mario';

export interface DefaultAccountSeed {
  key: string;
  displayLegajo: string;
  userId: string;
  assignLegajoToUser: boolean;
  passwordHash: string;
}

/**
 * Pre-computed salted PBKDF2-SHA256 hashes (100,000 iterations, unique 16-byte random salt per user).
 * Plaintext passwords are never stored in Firestore or client source code.
 */
export const DEFAULT_ACCOUNT_SEEDS: DefaultAccountSeed[] = [
  {
    key: 'whx4817',
    displayLegajo: 'WHX4817',
    userId: 'user-camila',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$e72d3fdd6b9228fc311e05178e89598a$a0a661238d1c5b91eed2a272ec85dc0908c1a178b856ff0327a9921dd539a651',
  },
  {
    key: 'whx2649',
    displayLegajo: 'WHX2649',
    userId: 'user-martin',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$22235b52ef05fac2bb539237da3d74be$3cebbfd08870b4a4b26e0dcddcdc5d9cd919f11ff347a9bd577dbafa957f079d',
  },
  {
    key: 'whx6915',
    displayLegajo: 'WHX6915',
    userId: 'user-nahir',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$d94bbfe1d2869ca46331c267e9961c65$b522ebb09eb959b19a3d52b5eaa8eb5a76287841d1169c8d5d79230cf912e2c5',
  },
  {
    key: 'whx3248',
    displayLegajo: 'WHX3248',
    userId: 'user-eduardo',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$fef8b7641f4b0cb9a51c0cbf28b9e03e$16d38773cb7d678e8363254a1b227e1822b753f149da242c4f6a49118d6f05fd',
  },
  {
    key: 'whx5631',
    displayLegajo: 'WHX5631',
    userId: 'user-zoe',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$af9217b7a561fd6018cf4f7b2c8d1f8b$b5230c536a0480769b10fd33643f67c10cf1f87617e366ca46418f4ba6b69523',
  },
  {
    key: 'whx4076',
    displayLegajo: 'WHX4076',
    userId: 'user-malena',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$eb78ee019ee19dfad7bdfb49fa15b317$4a70e841824463ec05eba0704c7889490c27c2fd9eb7d1d738316e3a46912248',
  },
  {
    key: 'whx8523',
    displayLegajo: 'WHX8523',
    userId: 'user-valentin',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$e308c81edd0076e55634d5d9ef759e09$f6a449b3bb9e26df22ad7a8c8751b8ca3fcd0417d120d87988bddf4fcdd0d565',
  },
  {
    key: 'whx1743',
    displayLegajo: 'WHX1743',
    userId: 'user-alvaro',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$fda887c00ed9167ef312aadf0a1c11c6$c2594cae4048c935a584d46e491503c92f9f6ff83b33be5213e70a56912adfa9',
  },
  {
    key: 'whxn101',
    displayLegajo: 'WHXN101',
    userId: 'user-valeria',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$9fcff9260967b7708fb55a6d8d8dacc4$b6d02ccad9f9994e140a5aa2d7c0f393975066036b2eac34de14301d99b6f315',
  },
  {
    key: 'whxn105',
    displayLegajo: 'WHXN105',
    userId: 'user-ivan',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$9247b449bb2cf99c47b7d59c957e3b7c$2c58b92939caa97c4b95ab731af0ff50c241d872377d06de339a0535366bbfcc',
  },
  {
    key: 'whxn103',
    displayLegajo: 'WHXN103',
    userId: 'user-fiama',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$6bb15e8c347f396f8f4d38101625f397$eade023a209a8d9cf85aaf1259c4d738a511ca18e3d55a9faeae09e30ca79940',
  },
  {
    key: 'whxn104',
    displayLegajo: 'WHXN104',
    userId: 'user-betiana',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$08d98ee22c4552b92c247305e0de22a0$158be08d483cabd220b0775f987c8804a44a77cf5c0b5cea2a636dd02e2c9a82',
  },
  {
    key: 'whxn106',
    displayLegajo: 'WHXN106',
    userId: 'user-leandro',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$d16ef72044e8e5ed0e332dc1d977b958$0b561516ee239b0ab4bb7de1fe56ed76bbb6c528d1a1ab22dbb80d26028d0a73',
  },
  {
    key: 'whxn107',
    displayLegajo: 'WHXN107',
    userId: 'user-elizabet',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$557b0c8e7f21eef006b3809ecae7d9eb$7f2e52fc8359cb74a8adcd9a518c77c1cc28ff2bd174dfe57c7b3a5c2704c0ec',
  },
  {
    key: 'whxn108',
    displayLegajo: 'WHXN108',
    userId: 'user-luz',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$14f8841f340296169181aa9c7d62fe1f$563100775a80f5752559bc82bc5ddfd9aa7a6b4f528fd51dd11514a21ea3c319',
  },
  {
    key: 'whxn109',
    displayLegajo: 'WHXN109',
    userId: 'user-sofia',
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$8f4292d778a32bdd00b3a1dddbc3ff26$ce8603bbff5e52dce469c7bab901dcd9e7b6f10b21214c3247a958bc0be51c85',
  },
  {
    key: 'mario',
    displayLegajo: MARIO_LOGIN_KEY,
    userId: MARIO_USER_ID,
    assignLegajoToUser: false,
    passwordHash:
      'pbkdf2$100000$d07fc32a38e8f2860966a7f5f99ef9c2$20abdc778721b6bfac98b826f75cfc75dd12963dca81f30c941e85d642f74482',
  },
  {
    key: PRIMARY_ADMIN_LEGAJO,
    displayLegajo: PRIMARY_ADMIN_LEGAJO,
    userId: PRIMARY_ADMIN_ID,
    assignLegajoToUser: true,
    passwordHash:
      'pbkdf2$100000$984900309988795ba431aaa7d42f15d0$fb2ff335c4c2ab5e1cf9edda7c84a6e7548cc0d810d65d29914413afc467d043',
  },
];

export const DEFAULT_CREDENTIAL_HASHES: Record<string, string> = Object.fromEntries(
  DEFAULT_ACCOUNT_SEEDS.map((s) => [s.key, s.passwordHash])
);

const PBKDF2_ITERATIONS = 100000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

export function getEffectiveLoginKey(user: User | null | undefined): string | null {
  if (!user) return null;
  if (user.legajo && user.legajo.trim()) return user.legajo.trim();
  if (user.id === MARIO_USER_ID) return MARIO_LOGIN_KEY;
  if (user.id === PRIMARY_ADMIN_ID) return PRIMARY_ADMIN_LEGAJO;
  return null;
}

export function isPrimaryAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  return (
    user.id === PRIMARY_ADMIN_ID ||
    normalizeLegajoKey(user.legajo || '') === PRIMARY_ADMIN_LEGAJO
  );
}

export function normalizeLegajoDisplay(raw: string): string {
  return raw.trim();
}

export function normalizeLegajoKey(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidLegajoFormat(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 40) return false;
  return /^[a-zA-Z0-9_-]+$/.test(trimmed);
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length % 2 !== 0) {
    throw new Error('Hex inválido');
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Hash a plaintext password with a random 16-byte salt using PBKDF2-SHA256 (Web Crypto API).
 * Returns format: pbkdf2$<iterations>$<saltHex>$<hashHex>
 */
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    HASH_BITS
  );

  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

/**
 * Verify a plaintext password against a stored PBKDF2-SHA256 hash using constant-time comparison.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const parts = storedHash.split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;

    const iterations = parseInt(parts[1], 10);
    if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 1000000) {
      return false;
    }

    const salt = hexToBytes(parts[2]);
    const expected = hexToBytes(parts[3]);
    const encoder = new TextEncoder();

    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );

    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt as BufferSource,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      expected.length * 8
    );

    return constantTimeEqual(new Uint8Array(derived), expected);
  } catch {
    return false;
  }
}

/**
 * Generate a strong, human-readable temporary password without ambiguous characters.
 */
export function generateTemporaryPassword(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);

  let password = '';
  for (let i = 0; i < length; i++) {
    password += alphabet[values[i] % alphabet.length];
  }
  return password;
}

/**
 * Normalize a person's name for fuzzy matching (strips accents, lowercases, sorts tokens).
 */
export function normalizeNameTokens(name: string): string[] {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .sort();
}

export interface ParsedLegajoRow {
  rowIndex: number;
  rawLine: string;
  legajo: string;
  rawName: string;
  status: 'matched' | 'ambiguous' | 'unmatched' | 'invalid';
  matchedUserId: string | null;
  candidateUserIds: string[];
  reason?: string;
}

const HEADER_WORDS = new Set([
  'legajo',
  'legajos',
  'nombre',
  'nombres',
  'colaborador',
  'colaboradores',
  'empleado',
  'empleados',
  'usuario',
  'apellido',
  'name',
]);

function looksLikeLegajoToken(token: string): boolean {
  const t = token.trim();
  if (!t || !/^[a-zA-Z0-9_-]+$/.test(t)) return false;
  // Contains at least one digit, or matches known short code style
  return /\d/.test(t);
}

/**
 * Parses a pasted list or CSV/TSV of (legajo, nombre) in either order and matches
 * against existing users ignoring accents, case, and word order.
 */
export function parseAndMatchLegajoList(text: string, users: User[]): ParsedLegajoRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const nonAdminPool = users.filter((u) => u.id !== PRIMARY_ADMIN_ID);
  const indexedUsers = nonAdminPool.map((user) => ({
    user,
    tokens: normalizeNameTokens(user.name),
  }));

  const results: ParsedLegajoRow[] = [];

  lines.forEach((rawLine, idx) => {
    // Check header lines
    const headerTokens = rawLine
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[\s|,;\t]+/)
      .filter(Boolean);
    if (
      idx === 0 &&
      headerTokens.length > 0 &&
      headerTokens.every((t) => HEADER_WORDS.has(t))
    ) {
      return;
    }

    let legajo = '';
    let rawName = '';

    // 1. Try explicit delimiters: tab, semicolon, pipe, comma
    const delimiterMatch = rawLine.match(/[\t;|,]/);
    if (delimiterMatch) {
      const parts = rawLine
        .split(/[\t;|,]/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        if (looksLikeLegajoToken(parts[0]) && !looksLikeLegajoToken(parts[1])) {
          legajo = parts[0];
          rawName = parts.slice(1).join(' ');
        } else if (looksLikeLegajoToken(parts[parts.length - 1])) {
          legajo = parts[parts.length - 1];
          rawName = parts.slice(0, -1).join(' ');
        } else {
          legajo = parts[0];
          rawName = parts.slice(1).join(' ');
        }
      }
    } else {
      // 2. Space-separated: legajo at start or end
      const words = rawLine.split(/\s+/).filter(Boolean);
      if (words.length >= 2) {
        if (looksLikeLegajoToken(words[0]) && !looksLikeLegajoToken(words[words.length - 1])) {
          legajo = words[0];
          rawName = words.slice(1).join(' ');
        } else if (looksLikeLegajoToken(words[words.length - 1])) {
          legajo = words[words.length - 1];
          rawName = words.slice(0, -1).join(' ');
        } else {
          legajo = words[words.length - 1];
          rawName = words.slice(0, -1).join(' ');
        }
      }
    }

    if (!legajo || !rawName || !isValidLegajoFormat(legajo)) {
      results.push({
        rowIndex: idx + 1,
        rawLine,
        legajo: legajo.trim(),
        rawName: rawName.trim() || rawLine,
        status: 'invalid',
        matchedUserId: null,
        candidateUserIds: [],
        reason: !legajo
          ? 'No se detectó el número de legajo'
          : !isValidLegajoFormat(legajo)
          ? 'El legajo solo puede contener letras, números, "-" y "_"'
          : 'Falta el nombre del integrante',
      });
      return;
    }

    const inputTokens = normalizeNameTokens(rawName);
    const inputJoined = inputTokens.join(' ');

    // Tier 1: Exact token-set match (ignores accents, case, word order)
    const exactMatches = indexedUsers.filter(
      (u) => u.tokens.join(' ') === inputJoined
    );
    if (exactMatches.length === 1) {
      results.push({
        rowIndex: idx + 1,
        rawLine,
        legajo: normalizeLegajoDisplay(legajo),
        rawName,
        status: 'matched',
        matchedUserId: exactMatches[0].user.id,
        candidateUserIds: [exactMatches[0].user.id],
      });
      return;
    }
    if (exactMatches.length > 1) {
      results.push({
        rowIndex: idx + 1,
        rawLine,
        legajo: normalizeLegajoDisplay(legajo),
        rawName,
        status: 'ambiguous',
        matchedUserId: null,
        candidateUserIds: exactMatches.map((m) => m.user.id),
        reason: 'Hay más de un integrante con ese mismo nombre',
      });
      return;
    }

    // Tier 2: Shared surname / high token overlap (flags as ambiguous for manual confirmation)
    const inputSet = new Set(inputTokens);
    const scored = indexedUsers
      .map((item) => {
        const shared = item.tokens.filter((t) => inputSet.has(t));
        const union = new Set([...item.tokens, ...inputTokens]).size;
        const score = union > 0 ? shared.length / union : 0;
        return { user: item.user, sharedCount: shared.length, score };
      })
      .filter((s) => s.sharedCount >= 1)
      .sort((a, b) => b.score - a.score || b.sharedCount - a.sharedCount);

    if (scored.length > 0 && (scored[0].score >= 0.3 || scored[0].sharedCount >= 1)) {
      const topScore = scored[0].score;
      const candidates = scored
        .filter((s) => s.score >= Math.max(0.25, topScore - 0.25))
        .slice(0, 4)
        .map((s) => s.user.id);

      results.push({
        rowIndex: idx + 1,
        rawLine,
        legajo: normalizeLegajoDisplay(legajo),
        rawName,
        status: 'ambiguous',
        matchedUserId: null,
        candidateUserIds: candidates,
        reason:
          candidates.length === 1
            ? 'Coincidencia parcial — confirmá manualmente'
            : 'Varios posibles integrantes — elegí manualmente',
      });
      return;
    }

    results.push({
      rowIndex: idx + 1,
      rawLine,
      legajo: normalizeLegajoDisplay(legajo),
      rawName,
      status: 'unmatched',
      matchedUserId: null,
      candidateUserIds: [],
      reason: 'No se encontró coincidencia',
    });
  });

  return results;
}
