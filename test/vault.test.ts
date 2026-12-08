import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decrypt, encrypt, exists, generate, load, save } from '../src/vault.js';

const entries = { github: { login: 'me', password: 'p@ss' } };

describe('vault', () => {
  it('round-trips', () => {
    expect(decrypt(encrypt(entries, 'master'), 'master')).toEqual(entries);
  });

  it('rejects a wrong password', () => {
    expect(() => decrypt(encrypt(entries, 'master'), 'other')).toThrow('Wrong password');
  });

  it('rejects tampered data', () => {
    const env = encrypt(entries, 'master');
    const data = Buffer.from(env.data, 'base64');
    data[0] = (data[0] ?? 0) ^ 1;
    expect(() => decrypt({ ...env, data: data.toString('base64') }, 'master')).toThrow();
  });

  it('uses a fresh salt and iv', () => {
    const a = encrypt(entries, 'master');
    const b = encrypt(entries, 'master');
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
  });

  it('saves and loads a file', async () => {
    const file = join(await mkdtemp(join(tmpdir(), 'keep-')), 'vault.json');
    expect(await exists(file)).toBe(false);
    await save(entries, 'master', file);
    expect(await load('master', file)).toEqual(entries);
  });

  it('generates passwords of the requested length', () => {
    expect(generate(32)).toHaveLength(32);
  });
});

describe('keys', () => {
  it('generates valid seed phrases', async () => {
    const { newSeed, normalizeSeed } = await import('../src/keys.js');
    expect(newSeed(12).split(' ')).toHaveLength(12);
    expect(newSeed(24).split(' ')).toHaveLength(24);
    expect(() => normalizeSeed('abandon abandon')).toThrow('Invalid seed');
  });

  it('generates an openssh key', async () => {
    const { newSshKey } = await import('../src/keys.js');
    const key = newSshKey('me');
    expect(key.privateKey).toMatch(/^-----BEGIN OPENSSH PRIVATE KEY-----\n/);
    expect(key.publicKey).toMatch(/^ssh-ed25519 \S+ me$/);
  });
});
