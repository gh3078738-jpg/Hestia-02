// Cross-platform helper for the Python backend.
// Usage: node scripts/backend.mjs <setup|init|api|migrate|test|backup>
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const isWindows = process.platform === 'win32';
const venvDir = path.join(backend, '.venv');
const venvPython = path.join(
  venvDir,
  isWindows ? 'Scripts' : 'bin',
  isWindows ? 'python.exe' : 'python',
);
const envFile = path.join(backend, '.env');
const envExample = path.join(root, '.env.example');

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: backend, stdio: 'inherit', ...options });
  if (result.error) {
    console.error(`Não foi possível executar ${command}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function findSystemPython() {
  const candidates = isWindows
    ? [
        ['py', ['-3']],
        ['python', []],
      ]
    : [
        ['python3', []],
        ['python', []],
      ];
  for (const [command, prefix] of candidates) {
    const probe = spawnSync(command, [...prefix, '--version'], { stdio: 'ignore' });
    if (!probe.error && probe.status === 0) return { command, prefix };
  }
  console.error('Python 3.11+ não encontrado. Instale o Python e tente novamente.');
  process.exit(1);
}

function ensureVenv() {
  if (existsSync(venvPython)) return;
  console.log('› Criando ambiente virtual em backend/.venv');
  const { command, prefix } = findSystemPython();
  run(command, [...prefix, '-m', 'venv', '.venv'], { cwd: backend });
}

function installBackend() {
  ensureVenv();
  console.log('› Instalando dependências do backend');
  run(venvPython, ['-m', 'pip', 'install', '--upgrade', 'pip', 'setuptools', 'wheel'], {
    cwd: backend,
  });
  run(venvPython, ['-m', 'pip', 'install', '-e', '.[test]'], { cwd: backend });
}

function readEnvValue(key, fallback = '') {
  if (!existsSync(envFile)) return fallback;
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    if (line.startsWith(`${key}=`)) return line.slice(key.length + 1);
  }
  return fallback;
}

function ensureEnvFile() {
  if (existsSync(envFile)) return false;
  if (!existsSync(envExample)) {
    console.error('Arquivo .env.example não encontrado.');
    process.exit(1);
  }

  const jwtSecret = randomBytes(48).toString('base64url');
  const superPassword = `Hestia-${randomBytes(12).toString('base64url')}`;
  const demoPassword = `Demo-${randomBytes(12).toString('base64url')}`;

  let content = readFileSync(envExample, 'utf8');
  content = content
    .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${jwtSecret}`)
    .replace(/^SUPER_ADMIN_PASSWORD=.*$/m, `SUPER_ADMIN_PASSWORD=${superPassword}`)
    .replace(/^DEMO_PASSWORD=.*$/m, `DEMO_PASSWORD=${demoPassword}`);

  writeFileSync(envFile, content, { encoding: 'utf8' });
  mkdirSync(path.join(backend, 'backups'), { recursive: true });

  console.log('\n✓ backend/.env criado com segredos aleatórios.');
  console.log('  Guarde estas credenciais iniciais:\n');
  console.log(`  Administrador: ${readEnvValue('SUPER_ADMIN_EMAIL')}`);
  console.log(`  Senha:         ${superPassword}`);
  console.log(`  Demo (moradores/portaria): ${demoPassword}`);
  console.log('\n  Troque a senha no primeiro acesso e não versione backend/.env.\n');
  return true;
}

function migrate() {
  run(venvPython, ['-m', 'alembic', 'upgrade', 'head'], { cwd: backend });
}

function setup() {
  installBackend();
  ensureEnvFile();
  console.log('› Aplicando migrações e criando a primeira conta');
  migrate();
  run(venvPython, ['-m', 'app.cli', 'init'], { cwd: backend });
  console.log('\n✓ Backend pronto. Inicie com: pnpm dev:api (ou pnpm dev:all)');
}

function api() {
  ensureVenv();
  migrate();
  const port = process.env.PORT || readEnvValue('PORT', '4000');
  run(
    venvPython,
    [
      '-m',
      'uvicorn',
      'app.main:app',
      '--host',
      '127.0.0.1',
      '--port',
      port,
      '--reload',
      '--reload-dir',
      'app',
    ],
    { cwd: backend },
  );
}

function test() {
  ensureVenv();
  run(venvPython, ['-m', 'pytest'], { cwd: backend });
}

function backup() {
  ensureVenv();
  run(venvPython, ['-m', 'app.cli', 'backup'], { cwd: backend });
}

const command = process.argv[2];
switch (command) {
  case 'setup':
    setup();
    break;
  case 'init':
    ensureVenv();
    migrate();
    run(venvPython, ['-m', 'app.cli', 'init'], { cwd: backend });
    break;
  case 'api':
    api();
    break;
  case 'migrate':
    ensureVenv();
    migrate();
    break;
  case 'test':
    test();
    break;
  case 'backup':
    backup();
    break;
  default:
    console.error('Uso: node scripts/backend.mjs <setup|init|api|migrate|test|backup>');
    process.exit(1);
}
