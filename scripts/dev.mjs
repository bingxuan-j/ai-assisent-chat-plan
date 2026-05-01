import { spawn } from 'node:child_process';

const shellCommand = process.platform === 'win32'
  ? process.env.ComSpec || 'cmd.exe'
  : 'sh';

const childEnv = createChildEnv(process.env);

const children = [
  spawnShellCommand('npm run dev:server'),
  spawnShellCommand('npm run dev:client'),
];

let isShuttingDown = false;

function spawnShellCommand(command) {
  const args =
    process.platform === 'win32'
      ? ['/d', '/s', '/c', command]
      : ['-lc', command];

  return spawn(shellCommand, args, {
    cwd: process.cwd(),
    env: childEnv,
    stdio: 'inherit',
  });
}

function shutdown(exitCode = 0) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }

  setTimeout(() => {
    for (const child of children) {
      if (!child.killed) {
        child.kill('SIGKILL');
      }
    }

    process.exit(exitCode);
  }, 250);
}

for (const child of children) {
  child.on('error', (error) => {
    console.error('[dev] failed to start child process:', error);
    shutdown(1);
  });

  child.on('exit', (code) => {
    shutdown(code ?? 0);
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

function createChildEnv(sourceEnv) {
  return Object.fromEntries(
    Object.entries(sourceEnv).filter(
      ([key, value]) => !key.startsWith('=') && typeof value === 'string',
    ),
  );
}
