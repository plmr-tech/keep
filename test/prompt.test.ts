import { afterEach, describe, expect, it, vi } from 'vitest';
import { ask, view } from '../src/prompt.js';

const strip = (text: string): string => text.replace(/\u001b\[[0-9;]*m/g, '');

describe('view', () => {
  it('masks a password', () => {
    expect(view('secret', 'mask', false)).toEqual({ text: '******', back: 0 });
  });

  it('shows a placeholder for an empty seed', () => {
    expect(strip(view('', 'seed', false).text)).toBe('(Enter to generate)');
  });

  it('counts finished words and hints the current one', () => {
    const { text, back } = view('abandon sat', 'seed', false);
    expect(strip(text)).toBe('[1] * satisfy  satisfy satoshi');
    expect(back).toBeGreaterThan(0);
  });

  it('counts all words when done', () => {
    expect(view('abandon sat', 'seed', true).text).toBe('[2] **');
  });

  it('keeps a long seed inside the width', () => {
    const words = Array(24).fill('abandon').join(' ') + ' sat';
    expect(strip(view(words, 'seed', false, 60).text).length).toBeLessThanOrEqual(60);
  });
});

describe('ask', () => {
  afterEach(() => vi.restoreAllMocks());

  async function type(keys: string, mode: 'mask' | 'seed'): Promise<string> {
    const stdin = process.stdin as unknown as { isTTY: boolean; setRawMode: () => void };
    stdin.isTTY = true;
    stdin.setRawMode = () => {};
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const result = ask('Prompt ', mode);
    for (const key of keys) process.stdin.emit('data', key);
    return result;
  }

  it('returns the typed value', async () => {
    expect(await type('secret\r', 'mask')).toBe('secret');
  });

  it('completes seed words with Tab', async () => {
    expect(await type('aba\tsat\tsu\t\r', 'seed')).toBe('abandon satisfy subject');
  });

  it('handles backspace', async () => {
    expect(await type('abx\u007fc\r', 'mask')).toBe('abc');
  });
});
