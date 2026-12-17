const { execSync, spawnSync } = require('child_process');
const path = require('path');

const backendDir = path.resolve(__dirname, '..');

function runGenerate() {
  execSync('npx prisma generate', {
    cwd: backendDir,
    stdio: 'inherit',
    env: process.env,
  });
}

function runMigrateDeploy() {
  const result = spawnSync('npx prisma migrate deploy', {
    cwd: backendDir,
    env: process.env,
    encoding: 'utf8',
    shell: true,
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);

  return {
    status: result.status ?? 1,
    output: `${result.stdout || ''}\n${result.stderr || ''}`,
  };
}

async function resolveKnownFailedMigrations() {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  try {
    console.log(
      '[vercel-prisma] Detectada migration travada (P3009). Marcando como rolled back para destravar...'
    );
    await prisma.$executeRawUnsafe(
      `UPDATE "_prisma_migrations" SET "rolled_back_at" = NOW() WHERE "migration_name" IN ('20260723232653_init', '20261217180000_matches_pix_whatsapp') AND "finished_at" IS NULL AND "rolled_back_at" IS NULL`
    );
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  console.log('[vercel-prisma] Gerando Prisma Client...');
  runGenerate();

  const shouldDeploy =
    Boolean(process.env.DATABASE_URL) &&
    (process.env.VERCEL === '1' || process.argv.includes('--deploy'));

  if (!shouldDeploy) {
    console.log('[vercel-prisma] Pulando prisma migrate deploy fora do ambiente de deploy.');
    return;
  }

  console.log('[vercel-prisma] Executando prisma migrate deploy no banco...');
  let attempt = runMigrateDeploy();

  if (
    attempt.status !== 0 &&
    attempt.output.includes('P3009') &&
    (attempt.output.includes('20260723232653_init') ||
      attempt.output.includes('20261217180000_matches_pix_whatsapp'))
  ) {
    await resolveKnownFailedMigrations();
    console.log('[vercel-prisma] Reexecutando prisma migrate deploy...');
    attempt = runMigrateDeploy();
  }

  if (attempt.status !== 0) {
    process.exit(attempt.status || 1);
  }
}

main().catch((err) => {
  console.error('[vercel-prisma] Erro inesperado:', err);
  process.exit(1);
});
