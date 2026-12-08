import pc from 'picocolors';
import { suggest } from './keys.js';

type Mode = 'mask' | 'seed';

export function view(value: string, mode: Mode, done: boolean, width = 80): { text: string; back: number } {
  if (mode === 'mask') return { text: '*'.repeat(Math.min(value.length, width)), back: 0 };
  if (!value && !done) {
    const hint = '(Enter to generate)';
    return { text: pc.dim(hint), back: hint.length };
  }
  const words = value.split(' ');
  const last = words.pop() ?? '';
  if (done) {
    const all = last ? [...words, last] : words;
    return { text: `[${all.length}] ${'*'.repeat(all.length)}`, back: 0 };
  }
  const head = `[${words.length}] ${'*'.repeat(words.length)}${words.length ? ' ' : ''}`;
  const options = last ? suggest(last) : [];
  const ghost = options[0]?.slice(last.length) ?? '';
  const rest = options.length ? `  ${options.join(' ')}` : '';
  const room = Math.max(0, width - head.length - last.length);
  const hint = `${ghost}${rest}`.slice(0, room);
  return { text: `${head}${last}${pc.dim(hint)}`, back: hint.length };
}

export function ask(prompt: string, mode: Mode | 'plain' = 'mask'): Promise<string> {
  return new Promise((resolve) => {
    const label = `  ${pc.dim('>')}  ${prompt}`;
    const stdin = process.stdin;
    if (!stdin.isTTY || mode === 'plain') {
      process.stderr.write(label);
      stdin.setEncoding('utf8');
      stdin.once('data', (chunk: string) => {
        stdin.pause();
        process.stderr.write('\n\n');
        resolve(chunk.split(/\r?\n/)[0] ?? '');
      });
      return;
    }
    let value = '';
    const draw = (done = false): void => {
      const width = (process.stderr.columns || process.stdout.columns || 80) - (5 + prompt.length) - 1;
      const { text, back } = view(value, mode, done, width);
      process.stderr.write(`\r\x1b[K${label}${text}${back ? `\x1b[${back}D` : ''}`);
    };
    const complete = (): void => {
      if (mode !== 'seed') return;
      const last = value.split(' ').pop() ?? '';
      const first = last ? suggest(last, 1)[0] : undefined;
      if (first) value = `${value.slice(0, value.length - last.length)}${first} `;
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    draw();
    const onData = (chunk: string): void => {
      if (chunk === '\x1b[C') complete();
      else if (!chunk.startsWith('\x1b')) {
        for (const c of chunk) {
          if (c === '\r' || c === '\n') {
            stdin.setRawMode(false);
            stdin.pause();
            stdin.off('data', onData);
            draw(true);
            process.stderr.write('\n\n');
            resolve(value.trim());
            return;
          }
          if (c === '\u0003') {
            process.stderr.write('\n');
            process.exit(130);
          }
          if (c === '\t') complete();
          else if (c === '\u007f' || c === '\b') value = value.slice(0, -1);
          else if (c === ' ' && mode === 'seed') {
            if (value && !value.endsWith(' ')) value += ' ';
          } else if (c >= ' ') value += c;
        }
      }
      draw();
    };
    stdin.on('data', onData);
  });
}
