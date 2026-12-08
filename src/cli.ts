#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import pc from 'picocolors';
import { newSeed, newSshKey, normalizeSeed } from './keys.js';
import { writeClipboard } from './clipboard.js';
import { ask } from './prompt.js';
import { banner, card, fail, help, kindPaint, ok, table, type Field } from './ui.js';
import { exists, generate, load, save, vaultPath, type Entries } from './vault.js';

async function master(confirm = false): Promise<string> {
  if (process.env.KEEP_PASSWORD) return process.env.KEEP_PASSWORD;
  const password = await ask('Master password ');
  if (!password) throw new Error('Empty password');
  if (confirm && (await ask('Repeat ')) !== password) throw new Error('Passwords do not match');
  return password;
}

async function open(): Promise<{ entries: Entries; password: string }> {
  if (!(await exists())) throw new Error('No vault. Run: keep init');
  const password = await master();
  return { entries: await load(password), password };
}

function resolve(entries: Entries, ref: string): string {
  const names = Object.keys(entries).sort();
  const picked = /^\d+$/.test(ref) ? names[Number(ref) - 1] : ref;
  if (!picked || !entries[picked]) throw new Error(`"${ref}" not found`);
  return picked;
}

const COMMANDS = new Set(['init', 'add', 'seed', 'ssh', 'pub', 'get', 'list', 'rm', 'gen', 'copy', 'passwd']);

function publicFromFile(file: string): string | undefined {
  try {
    const out = execFileSync('ssh-keygen', ['-y', '-f', file], { stdio: ['ignore', 'pipe', 'ignore'] });
    return out.toString('utf8').trim() || undefined;
  } catch {
    return undefined;
  }
}

async function main(): Promise<void> {
  const [cmd, name, extra] = process.argv.slice(2);
  console.error(cmd && COMMANDS.has(cmd) ? '' : banner());
  switch (cmd) {
    case 'init': {
      if (await exists()) throw new Error(`Vault already exists: ${vaultPath()}`);
      await save({}, await master(true));
      console.log(ok(`Created ${pc.dim(vaultPath())}`));
      return;
    }
    case 'add': {
      if (!name) throw new Error('Usage: keep add <name> [login]');
      const { entries, password } = await open();
      if (entries[name]) throw new Error(`"${name}" already exists`);
      const typed = await ask('Password (empty to generate) ');
      const value = typed || generate();
      entries[name] = { login: extra ?? '', password: value };
      await save(entries, password);
      console.log(ok(`Added ${pc.bold(name)}`));
      if (!typed) console.log(`\n${card([['Password', value, pc.yellow]])}`);
      return;
    }
    case 'seed': {
      if (!name) throw new Error('Usage: keep seed <name> [12|24]');
      const { entries, password } = await open();
      if (entries[name]) throw new Error(`"${name}" already exists`);
      const typed = await ask('Seed phrase ', 'seed');
      const seed = typed ? normalizeSeed(typed) : newSeed(extra === '24' ? 24 : 12);
      entries[name] = { login: '', password: seed, kind: 'seed' };
      await save(entries, password);
      console.log(ok(`Added seed ${pc.bold(name)}`));
      if (!typed) console.log(`\n${card([['Seed', seed, pc.yellow]])}`);
      return;
    }
    case 'ssh': {
      if (!name) throw new Error('Usage: keep ssh <name> [file]');
      const { entries, password } = await open();
      if (entries[name]) throw new Error(`"${name}" already exists`);
      if (extra) {
        const text = await readFile(extra, 'utf8');
        if (!text.includes('PRIVATE KEY')) throw new Error('Not a private key file');
        entries[name] = { login: '', password: text, kind: 'ssh', pub: publicFromFile(extra) };
      } else {
        const key = newSshKey(name);
        entries[name] = { login: '', password: key.privateKey, kind: 'ssh', pub: key.publicKey };
      }
      await save(entries, password);
      console.log(ok(`Added ssh key ${pc.bold(name)}`));
      const pub = entries[name]?.pub;
      if (pub) console.log(`\n${card([['Public', pub, pc.yellow]])}`);
      return;
    }
    case 'pub': {
      if (!name) throw new Error('Usage: keep pub <name|#>');
      const { entries } = await open();
      const key = resolve(entries, name);
      const pub = entries[key]?.pub;
      if (!pub) throw new Error(`"${key}" has no public key`);
      console.log(pub);
      return;
    }
    case 'copy': {
      if (!name) throw new Error('Usage: keep copy <name|#>');
      const { entries } = await open();
      const key = resolve(entries, name);
      writeClipboard(entries[key]!.password);
      console.log(ok(`Copied ${pc.bold(key)}, clipboard clears in 15s`));
      const clear = (): void => {
        writeClipboard('');
        process.exit(0);
      };
      process.once('SIGINT', clear);
      await new Promise((done) => setTimeout(done, 15000));
      clear();
      return;
    }
    case 'passwd': {
      const { entries } = await open();
      const fresh = await ask('New master password ');
      if (!fresh) throw new Error('Empty password');
      if ((await ask('Repeat ')) !== fresh) throw new Error('Passwords do not match');
      await save(entries, fresh);
      console.log(ok('Master password changed'));
      return;
    }
    case 'get': {
      if (!name) throw new Error('Usage: keep get <name|#>');
      const { entries } = await open();
      const key = resolve(entries, name);
      const entry = entries[key]!;
      const text = entry.password.endsWith('\n') ? entry.password : `${entry.password}\n`;
      if (!process.stdout.isTTY) {
        process.stdout.write(text);
        return;
      }
      const kind = entry.kind ?? 'password';
      const multiline = entry.password.includes('\n');
      const fields: Field[] = [
        ['Name', key, pc.bold],
        ['Type', kind, kindPaint(kind)],
      ];
      if (entry.login) fields.push(['Login', entry.login]);
      if (entry.pub) fields.push(['Public', entry.pub]);
      if (!multiline) fields.push([kind === 'seed' ? 'Seed' : 'Password', entry.password, pc.yellow]);
      console.log(card(fields));
      if (multiline) console.log(`\n${text}`);
      return;
    }
    case 'list': {
      const { entries } = await open();
      const names = Object.keys(entries).sort();
      if (!names.length) {
        console.log(`  ${pc.dim('Empty. Add one: keep add <name>')}`);
        return;
      }
      const rows = names.map((key, i) => [
        String(i + 1),
        key,
        entries[key]?.kind ?? 'password',
        entries[key]?.login ?? '',
      ]);
      const paints = [pc.yellow, pc.bold, undefined, pc.cyan];
      console.log(
        table(['#', 'Name', 'Type', 'Login'], rows, (col, row) =>
          col === 2 ? kindPaint(row[2] ?? 'password') : (paints[col] ?? pc.reset),
        ),
      );
      return;
    }
    case 'rm': {
      if (!name) throw new Error('Usage: keep rm <name>');
      const { entries, password } = await open();
      const key = resolve(entries, name);
      delete entries[key];
      await save(entries, password);
      console.log(ok(`Removed ${pc.bold(key)}`));
      return;
    }
    case 'gen':
      console.log(`  ${pc.yellow(generate(name ? Number(name) : 20))}`);
      return;
    default:
      console.log(help(vaultPath()));
  }
}

main()
  .then(() => {
    if (process.stdout.isTTY) console.log();
  })
  .catch((error: Error) => {
    console.error(fail(error.message));
    console.error();
    process.exit(1);
  });
