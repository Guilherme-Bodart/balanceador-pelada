const { execSync } = require('child_process');
const path = require('path');

const backendDir = path.resolve(__dirname, '..');

function run(command) {
  execSync(command, {
    cwd: backendDir,
    stdio: 'inherit',
    env: process.env,
  });
}

console.log('[vercel-prisma] Gerando Prisma Client...');
run('npx prisma generate');

const shouldDeploy =
  Boolean(process.env.DATABASE_URL) &&
  (process.env.VERCEL === '1' || process.argv.includes('--deploy'));

if (shouldDeploy) {
  console.log('[vercel-prisma] Executando prisma migrate deploy no banco...');
  run('npx prisma migrate deploy');
} else {
  console.log('[vercel-prisma] Pulando prisma migrate deploy fora do ambiente de deploy.');
}
