// No dotenv or shell sourcing. The child processes get a new, loopback-only configuration.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { once } from 'node:events';
import pg from 'pg';

const root = fileURLToPath(new URL('../..', import.meta.url));
const dir = resolve(root, '.dadu-local');
const { initdb, pg_ctl } = await import(`@embedded-postgres/${process.platform}-${process.arch}`);
const dbDir = resolve(dir, 'pg16');
const passwordFile = resolve(dir, 'pg-password');
const loginFile = resolve(dir, 'login.txt');
const api = 'http://127.0.0.1:5001';
const port = '5173';
const origin = `http://127.0.0.1:${port}`;
const dbPort = '55432';
const secret = () => randomBytes(32).toString('hex');
mkdirSync(dir, { recursive: true, mode: 0o700 });
function remember(path, initial) {
  if (!existsSync(path)) writeFileSync(path, initial + '\n', { flag: 'wx', mode: 0o600 });
  return readFileSync(path, 'utf8').trim();
}
const password = remember(passwordFile, secret());
if (!/^[a-f0-9]{64}$/.test(password)) throw Error('Mật khẩu PostgreSQL local không hợp lệ');
const database = `postgresql://dadu:${password}@127.0.0.1:${dbPort}/dadu_dev`;
const [email, loginPassword] = remember(loginFile, `local@dadu.test\n${randomBytes(12).toString('hex')}`).split('\n');
const env = {
  ...process.env, NODE_ENV: 'development', DATABASE_URL: database,
  CLIENT_URL: origin, PORT: '5001', VITE_API_URL: api + '/api',
  JWT_SECRET: secret(), JWT_REFRESH_SECRET: secret(),
  CLOUDINARY_CLOUD_NAME: '', CLOUDINARY_API_KEY: '', CLOUDINARY_API_SECRET: '', CLOUDINARY_URL: '',
  SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: loginPassword,
};
const run = (bin, args, folder = '.') => execFileSync(bin, args, { env, cwd: resolve(root, folder), stdio: 'inherit' });
let started = false, stopping = false;
const children = [];
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  if (started) run(pg_ctl, ['-D', dbDir, '-m', 'fast', '-w', 'stop']);
}
for (const signal of ['SIGINT','SIGTERM','SIGHUP']) process.on(signal, stop);
function server(folder, args) {
  const child = spawn(process.execPath, args, { env, cwd: resolve(root, folder), stdio: 'inherit' });
  children.push(child);
  return once(child, 'exit').then(([code]) => { if (!stopping) process.exitCode = code || 1; });
}
try {
  if (!existsSync(resolve(dbDir, 'PG_VERSION'))) {
    run(initdb, ['-D', dbDir, '-U', 'dadu', '-E', 'UTF8', '--locale=C', '--auth=scram-sha-256', `--pwfile=${passwordFile}`]);
  }
  run(pg_ctl, ['-D', dbDir, '-l', resolve(dir, 'postgres.log'), '-o', `-p ${dbPort} -h 127.0.0.1 -k ''`, '-w', 'start']);
  started = true;
  const admin = new pg.Client({ connectionString: database.replace('/dadu_dev','/postgres') });
  await admin.connect();
  try {
    if (!(await admin.query("SELECT 1 FROM pg_database WHERE datname='dadu_dev'")).rowCount) await admin.query('CREATE DATABASE dadu_dev');
  } finally { await admin.end(); }
  for (const folder of ['backend', 'frontend']) {
    if (!existsSync(resolve(root,folder,'node_modules'))) run('npm', ['ci','--no-fund','--no-audit'], folder);
  }
  run('node_modules/.bin/prisma', ['generate'], 'backend');
  run('node_modules/.bin/prisma', ['migrate','deploy'], 'backend');
  const client = new pg.Client({ connectionString: database });
  await client.connect();
  try {
    if (!(await client.query('SELECT 1 FROM "User" LIMIT 1')).rowCount) run(process.execPath, ['prisma/seed.js'], 'backend');
  } finally { await client.end(); }
  if (!stopping) {
    console.log(`Dadu local: ${origin} · Tài khoản riêng trên máy: ${email}\nMật khẩu nằm ở dòng thứ hai của .dadu-local/login.txt (xem bằng: cat .dadu-local/login.txt).\nNhấn Ctrl+C để dừng.`);
    await Promise.race([server('backend',['src/index.js']), server('frontend',['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',port,'--strictPort'])]);
  }
} finally { stop(); }
