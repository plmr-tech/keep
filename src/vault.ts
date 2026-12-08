import { createCipheriv, createDecipheriv, randomBytes, randomInt, scryptSync } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export type Kind = 'password' | 'seed' | 'ssh';

export type Entries = Record<string, { login: string; password: string; kind?: Kind; pub?: string }>;

interface Envelope {
  v: 1;
  n: number;
  salt: string;
  iv: string;
  tag: string;
  data: string;
}

const N = 2 ** 17;
const R = 8;
const P = 1;

export function vaultPath(): string {
  return process.env.KEEP_FILE || join(homedir(), '.keep', 'vault.json');
}

function deriveKey(password: string, salt: Buffer, n: number): Buffer {
  return scryptSync(password, salt, 32, { N: n, r: R, p: P, maxmem: 256 * 1024 * 1024 });
}

export function encrypt(entries: Entries, password: string): Envelope {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', deriveKey(password, salt, N), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(entries), 'utf8'), cipher.final()]);
  return {
    v: 1,
    n: N,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
}

export function decrypt(envelope: Envelope, password: string): Entries {
  const key = deriveKey(password, Buffer.from(envelope.salt, 'base64'), envelope.n);
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  try {
    const plain = Buffer.concat([decipher.update(Buffer.from(envelope.data, 'base64')), decipher.final()]);
    return JSON.parse(plain.toString('utf8')) as Entries;
  } catch {
    throw new Error('Wrong password or corrupted vault');
  }
}

export async function exists(file = vaultPath()): Promise<boolean> {
  try {
    await readFile(file);
    return true;
  } catch {
    return false;
  }
}

export async function load(password: string, file = vaultPath()): Promise<Entries> {
  return decrypt(JSON.parse(await readFile(file, 'utf8')) as Envelope, password);
}

export async function save(entries: Entries, password: string, file = vaultPath()): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, JSON.stringify(encrypt(entries, password)), { encoding: 'utf8', mode: 0o600 });
  await rename(temp, file);
}

const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_';

export function generate(length = 20): string {
  return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}
