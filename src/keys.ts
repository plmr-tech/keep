import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { generateMnemonic, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

export function newSeed(words: 12 | 24 = 12): string {
  return generateMnemonic(wordlist, words === 24 ? 256 : 128);
}

export function normalizeSeed(input: string): string {
  const seed = input.trim().toLowerCase().split(/\s+/).join(' ');
  if (!validateMnemonic(seed, wordlist)) throw new Error('Invalid seed phrase');
  return seed;
}

function str(value: Buffer | string): Buffer {
  const data = Buffer.isBuffer(value) ? value : Buffer.from(value);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  return Buffer.concat([len, data]);
}

export function newSshKey(comment: string): { privateKey: string; publicKey: string } {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const pub = Buffer.from(publicKey.export({ format: 'jwk' }).x as string, 'base64url');
  const seed = Buffer.from(privateKey.export({ format: 'jwk' }).d as string, 'base64url');
  const blob = Buffer.concat([str('ssh-ed25519'), str(pub)]);
  const check = randomBytes(4);
  let body = Buffer.concat([check, check, str('ssh-ed25519'), str(pub), str(Buffer.concat([seed, pub])), str(comment)]);
  for (let i = 1; body.length % 8 !== 0; i++) body = Buffer.concat([body, Buffer.from([i])]);
  const count = Buffer.alloc(4);
  count.writeUInt32BE(1);
  const raw = Buffer.concat([
    Buffer.from('openssh-key-v1\0'),
    str('none'),
    str('none'),
    str(''),
    count,
    str(blob),
    str(body),
  ]);
  const lines = raw.toString('base64').match(/.{1,70}/g)!.join('\n');
  return {
    privateKey: `-----BEGIN OPENSSH PRIVATE KEY-----\n${lines}\n-----END OPENSSH PRIVATE KEY-----\n`,
    publicKey: `ssh-ed25519 ${blob.toString('base64')} ${comment}`,
  };
}

export function suggest(prefix: string, limit = 5): string[] {
  return wordlist.filter((word) => word.startsWith(prefix)).slice(0, limit);
}
