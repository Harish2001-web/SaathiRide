import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export interface AuthenticatedPrincipal {
  uid: string;
  email?: string;
  emailVerified: boolean;
  isAdmin: boolean;
  isDemoSession: boolean;
}

export interface AuthedRequest extends Request {
  principal?: AuthenticatedPrincipal;
}

const ADMIN_EMAIL = 'hellohell15959@gmail.com';

// Sliding-window in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(options: { windowMs: number; max: number; prefix: string }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.prefix}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);

    if (!existing || now > existing.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.max) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase token verification certificates');
  }
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: Date.now() + 3600_000 };
  return certs;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export async function verifyFirebaseIdToken(
  token: string,
  expectedProjectId: string
): Promise<AuthenticatedPrincipal | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    if (!payload.sub || payload.aud !== expectedProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${expectedProjectId}`) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const sig = base64UrlDecode(parts[2]);
    const valid = verifier.verify(cert, sig);
    if (!valid) return null;

    const emailVerified = payload.email_verified === true;
    const isAdmin = emailVerified && payload.email === ADMIN_EMAIL;

    return {
      uid: payload.sub,
      email: payload.email,
      emailVerified,
      isAdmin,
      isDemoSession: false,
    };
  } catch {
    return null;
  }
}

export function attachAuth(firebaseProjectId: string) {
  return async (req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) {
        const verified = await verifyFirebaseIdToken(token, firebaseProjectId);
        if (verified) {
          req.principal = verified;
          next();
          return;
        }
      }
    }

    // Demo session header strictly limited to simulated demo users when DEMO_MODE !== 'false'
    const demoUserId = req.headers['x-demo-user-id'];
    if (
      process.env.DEMO_MODE !== 'false' &&
      typeof demoUserId === 'string' &&
      /^demo-(rider|passenger|admin)-\d+$/.test(demoUserId)
    ) {
      req.principal = {
        uid: demoUserId,
        email: `${demoUserId}@demo.saathiride.in`,
        emailVerified: true,
        isAdmin: demoUserId === 'demo-admin-1',
        isDemoSession: true,
      };
    }

    next();
  };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.principal) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.principal) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!req.principal.isAdmin) {
    res.status(403).json({ error: 'Administrator authorization required.' });
    return;
  }
  next();
}

export function sanitizeString(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}
