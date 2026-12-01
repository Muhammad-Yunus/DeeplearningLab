import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq, and } from 'drizzle-orm';
import { db, ensureDatabaseSchema, getSafeDbErrorMessage } from './db/index.ts';
import { users, apiKeys } from './db/schema.ts';

const AUTH_SECRET = process.env.AUTH_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: string;
}

export interface ApiKeyIdentity {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
}

export interface AuthedRequest extends Request {
  user?: AuthenticatedUser;
  apiKey?: ApiKeyIdentity;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else {
        const keyBuf = Buffer.from(keyHex, 'hex');
        if (keyBuf.length !== derivedKey.length) return resolve(false);
        resolve(crypto.timingSafeEqual(keyBuf, derivedKey));
      }
    });
  });
}

export function signSessionToken(user: AuthenticatedUser): string {
  const payload = {
    sub: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  };
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');
  return `${headerB64}.${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string): AuthenticatedUser | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sigB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload.sub || (payload.exp && payload.exp < Math.floor(Date.now() / 1000))) {
      return null;
    }
    return {
      id: payload.sub,
      username: payload.username,
      email: payload.email,
      role: payload.role || 'engineer',
    };
  } catch {
    return null;
  }
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function generateApiKeyPair(): { rawKey: string; prefix: string; hash: string } {
  const randomPart = crypto.randomBytes(24).toString('hex');
  const rawKey = `dll_live_${randomPart}`;
  const prefix = rawKey.slice(0, 16);
  const hash = hashApiKey(rawKey);
  return { rawKey, prefix, hash };
}

export async function requireUserAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const decoded = verifySessionToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  try {
    await ensureDatabaseSchema();
    const [userRow] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        role: users.role,
      })
      .from(users)
      .where(eq(users.id, decoded.id))
      .limit(1);

    if (!userRow) {
      res.status(401).json({ error: 'User account no longer exists.' });
      return;
    }
    req.user = userRow;
    next();
  } catch (err: any) {
    console.error('requireUserAuth DB error:', err?.cause || err);
    res.status(500).json({ error: getSafeDbErrorMessage(err, 'Authentication check failed.') });
  }
}

export async function requireApiKeyAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const headerKey =
    (typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '') ||
    (req.headers.authorization?.startsWith('Bearer dll_')
      ? req.headers.authorization.slice(7).trim()
      : '');

  if (!headerKey) {
    res.status(401).json({
      error: 'API key required. Pass X-API-Key header with a valid Deep Learning Lab API key.',
    });
    return;
  }

  try {
    await ensureDatabaseSchema();
    const keyHash = hashApiKey(headerKey);
    const [keyRow] = await db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.keyHash, keyHash), eq(apiKeys.revoked, false)))
      .limit(1);

    if (!keyRow) {
      res.status(403).json({ error: 'Invalid or revoked API key.' });
      return;
    }

    // Update lastUsedAt asynchronously without blocking request
    db.update(apiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiKeys.id, keyRow.id))
      .catch(() => {});

    req.apiKey = {
      id: keyRow.id,
      userId: keyRow.userId,
      name: keyRow.name,
      keyPrefix: keyRow.keyPrefix,
      scopes: keyRow.scopes,
    };
    next();
  } catch (err: any) {
    console.error('requireApiKeyAuth DB error:', err?.cause || err);
    res.status(500).json({ error: getSafeDbErrorMessage(err, 'API key verification failed.') });
  }
}
