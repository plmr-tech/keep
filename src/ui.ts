import { createRequire } from 'node:module';
import pc from 'picocolors';

const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

export function banner(): string {
  const line = pc.dim('─'.repeat(44));
  return [
    '',
    `  ${pc.bold(pc.yellow('KEEP'))} ${pc.dim(`v${version}`)} ${pc.dim('·')} ${pc.dim('Developer')} ${pc.cyan('hello@plmr.tech')}`,
    `  ${line}`,
    `  ${pc.dim('Cipher')}     ${pc.cyan('AES-256-GCM')}`,
    `  ${pc.dim('Key')}        ${pc.cyan('scrypt')}`,
    `  ${line}`,
    '',
  ].join('\n');
}

const cmd = (name: string, args: string, text: string): string =>
  `  ${pc.green(name.padEnd(6))} ${pc.yellow(args.padEnd(16))} ${text}`;

export function help(file: string): string {
  return [
    `  ${pc.bold(pc.cyan('Usage'))}`,
    `  ${pc.green('keep')} ${pc.yellow('<command> [args]')}`,
    '',
    `  ${pc.bold(pc.cyan('Commands'))}`,
    cmd('init', '', 'create the vault'),
    cmd('list', '', 'list entries with numbers'),
    cmd('add', '<name> [login]', 'add an entry, password is typed or generated'),
    cmd('seed', '<name> [12|24]', 'crypto seed phrase: generate or type'),
    cmd('ssh', '<name> [file]', 'ssh key: generate ed25519 or import a file'),
    cmd('get', '<name|#>', 'print the password, seed or private key'),
    cmd('pub', '<name|#>', 'print the ssh public key'),
    cmd('copy', '<name|#>', 'copy the secret to the clipboard, cleared in 15s'),
    cmd('passwd', '', 'change the master password'),
    cmd('rm', '<name|#>', 'remove an entry'),
    cmd('gen', '[length]', 'print a random password'),
    '',
    `  ${pc.bold(pc.cyan('Environment'))}`,
    `  ${pc.yellow('KEEP_PASSWORD')}  ${pc.dim('skip the master password prompt')}`,
    `  ${pc.yellow('KEEP_FILE')}      ${pc.dim(`vault path, now ${file}`)}`,
    '',
    `  ${pc.bold(pc.cyan('Examples'))}`,
    `  ${pc.dim('$')} keep add github me`,
    `  ${pc.dim('$')} keep list`,
    `  ${pc.dim('$')} keep get 1`,
    `  ${pc.dim('$')} keep copy 1`,
  ].join('\n');
}

export const ok = (text: string): string => `  ${pc.green('✓')}  ${text}`;
export const fail = (text: string): string => `  ${pc.red('✕')}  ${pc.red(text)}`;

type Paint = (text: string) => string;
export type Field = [label: string, value: string, paint?: Paint];

export function card(fields: Field[]): string {
  const width = Math.max(...fields.map(([label]) => label.length));
  return fields
    .map(([label, value, paint = pc.cyan]) => `  ${pc.dim(label.padEnd(width))}  ${paint(value)}`)
    .join('\n');
}

export function table(head: string[], rows: string[][], paint: (col: number, row: string[]) => Paint): string {
  const widths = head.map((title, col) => Math.max(title.length, ...rows.map((row) => row[col]?.length ?? 0)));
  const line = (cells: string[], pick: (col: number) => Paint): string =>
    `  ${cells.map((cell, col) => pick(col)(cell.padEnd(widths[col] ?? 0))).join('  ')}`.trimEnd();
  const rule = pc.dim(`  ${widths.map((w) => '─'.repeat(w)).join('  ')}`);
  return [line(head, () => pc.dim), rule, ...rows.map((row) => line(row, (col) => paint(col, row)))].join('\n');
}

export const kindPaint = (kind: string): Paint =>
  kind === 'seed' ? pc.magenta : kind === 'ssh' ? pc.blue : pc.dim;
