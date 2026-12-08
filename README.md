# 🔑 KEEP

![Node](https://img.shields.io/badge/Node-22.12+-339933?logo=node.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Cipher](https://img.shields.io/badge/cipher-AES--256--GCM-blue)
![License](https://img.shields.io/badge/license-proprietary-red)

Passwords, seed phrases and SSH keys in your terminal.

One command: `keep`.

Everything lives in one encrypted file on your machine.

```
  #  Name    Type      Login
  ─  ──────  ────────  ─────
  1  github  password  me
  2  server  ssh
  3  wallet  seed
```

## ✨ Features

- 🔐 AES-256-GCM, key from the master password with scrypt.
- 🔑 Passwords: typed or generated.
- 🌱 Seed phrases: BIP39, 12 or 24 words, with word hints while you type.
- 🖥️ SSH keys: generate ed25519 or import a file, with the public key.
- 📋 Copy to the clipboard, cleared after 15 seconds.
- 🔢 Entries have numbers: `keep get 2`.
- 🎨 Colour output that stays clean in pipes.
- 🪟 Windows, macOS and Linux.

## 📦 Install

You need Node.js 22.12 or newer.

```bash
npm install -g @palmieri/keep
```

Or with pnpm:

```bash
pnpm add -g @palmieri/keep
```

## ▶️ Quick start

```bash
keep init
keep add github me
keep seed wallet
keep ssh server
keep list
keep get 1
keep copy 1
```

## 📖 Commands

| Command | What it does |
|---|---|
| `keep init` | Create the vault. |
| `keep list` | List entries with numbers. |
| `keep add <name> [login]` | Add a password, typed or generated. |
| `keep seed <name> [12\|24]` | Add a seed phrase, typed or generated. |
| `keep ssh <name> [file]` | Generate an ed25519 key or import a private key file. |
| `keep get <name\|#>` | Print the password, seed or private key. |
| `keep pub <name\|#>` | Print the SSH public key. |
| `keep copy <name\|#>` | Copy the secret, cleared in 15 seconds. |
| `keep rm <name\|#>` | Remove an entry. |
| `keep passwd` | Change the master password. |
| `keep gen [length]` | Print a random password. |

Run `keep` without arguments for the help.

When the output is not a terminal, `keep get` prints only the secret.

```bash
keep get server > ~/.ssh/id_ed25519
```

## 🔒 Security

The vault is one JSON file, `~/.keep/vault.json`.

Set `KEEP_FILE` to use another path.

The file holds a random salt and IV, and the GCM tag.

The key comes from scrypt with N=2^17, r=8, p=1.

A wrong password or a changed file fails the tag check.

Entry names are inside the encrypted part.

`KEEP_PASSWORD` skips the prompt.

It is meant for scripts and tests.

Do not use it for a personal vault: the password stays in the environment and in the shell history.

This is a small tool.

It has not been audited.

There is no recovery: a lost master password means a lost vault.

## 🛠️ Development

```bash
pnpm install
pnpm dev list
pnpm test
pnpm build
```

## 📄 License

Proprietary, all rights reserved. See `LICENSE`.
