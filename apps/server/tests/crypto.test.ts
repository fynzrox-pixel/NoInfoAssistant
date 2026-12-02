import { describe, it, expect } from 'vitest';
import { encryptSecret, decryptSecret, hashToken, randomToken } from '../src/lib/crypto';

describe('cryptography', () => {
  it('encrypts and decrypts secrets with AES-256-GCM', () => {
    const secret = 'sk-proj-super-secret-key-12345';
    const encrypted = encryptSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(encrypted.startsWith('v1:')).toBe(true);
    expect(decryptSecret(encrypted)).toBe(secret);
  });

  it('produces different ciphertexts for the same secret (random IV)', () => {
    expect(encryptSecret('abc')).not.toBe(encryptSecret('abc'));
  });

  it('rejects tampered ciphertext', () => {
    const parts = encryptSecret('secret').split(':');
    parts[3] = Buffer.from('tampered-data').toString('base64');
    expect(() => decryptSecret(parts.join(':'))).toThrow();
  });

  it('hashes tokens deterministically and generates unique tokens', () => {
    expect(hashToken('token')).toBe(hashToken('token'));
    expect(hashToken('token')).not.toBe(hashToken('other'));
    expect(randomToken()).not.toBe(randomToken());
    expect(randomToken()).toHaveLength(64);
  });
});
