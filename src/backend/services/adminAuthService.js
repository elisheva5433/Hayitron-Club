import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { generateSecret, generateURI, verify } from 'otplib';
import QRCode from 'qrcode';

const JWT_SECRET = process.env.JWT_SECRET;
const TOKEN_TTL = '2h';
const ISSUER = 'מועדון היתרון - ניהול';

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET is required in production');
}

// Falls back to a dev-only secret so local/test runs don't crash; never used in production.
const effectiveSecret = JWT_SECRET || 'dev-only-insecure-admin-secret-change-me';

export async function hashPassword(password) {
  return bcrypt.hash(String(password || ''), 12);
}

export async function verifyPassword(password, hash) {
  if (!hash) return false;
  return bcrypt.compare(String(password || ''), hash);
}

export function isBcryptHash(value) {
  return /^\$2[aby]\$/.test(String(value || ''));
}

export function signAdminToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    effectiveSecret,
    { expiresIn: TOKEN_TTL, issuer: ISSUER }
  );
}

export function verifyAdminToken(token) {
  return jwt.verify(token, effectiveSecret, { issuer: ISSUER });
}

export function generateTwoFactorSecret(email) {
  const secret = generateSecret();
  const otpauthUrl = generateURI({ issuer: ISSUER, label: email, secret });
  return { secret, otpauthUrl };
}

export async function generateTwoFactorQrCode(otpauthUrl) {
  return QRCode.toDataURL(otpauthUrl);
}

export async function verifyTwoFactorToken(secret, token) {
  if (!secret || !token) return false;
  try {
    const result = await verify({ secret, token: String(token).trim(), epochTolerance: 30 });
    return Boolean(result?.valid);
  } catch {
    return false;
  }
}
