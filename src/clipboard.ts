import { spawnSync } from 'node:child_process';

function command(): [string, string[]] {
  if (process.platform === 'win32') return ['clip', []];
  if (process.platform === 'darwin') return ['pbcopy', []];
  return process.env.WAYLAND_DISPLAY ? ['wl-copy', []] : ['xclip', ['-selection', 'clipboard']];
}

export function writeClipboard(text: string): void {
  const [bin, args] = command();
  const result = spawnSync(bin, args, { input: text, stdio: ['pipe', 'ignore', 'ignore'] });
  if (result.error || result.status !== 0) throw new Error(`Clipboard is not available (${bin})`);
}
