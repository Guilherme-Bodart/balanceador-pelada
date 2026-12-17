-- Migration idempotente para suportar partidas (lista de presença, fila de espera, sorteio salvo) e rateio/Pix/WhatsApp.

-- AlterTable: users (campos opcionais de Pix e WhatsApp para tesoureiro rotativo)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pixKey" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pixReceiverName" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pixCity" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "whatsappNumber" TEXT;

-- AlterTable: peladas (link do grupo de WhatsApp)
ALTER TABLE "peladas" ADD COLUMN IF NOT EXISTS "whatsappGroupUrl" TEXT;

-- CreateTable: matches
CREATE TABLE IF NOT EXISTS "matches" (
    "id" TEXT NOT NULL,
    "peladaId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3),
    "location" TEXT,
    "minPlayers" INTEGER NOT NULL DEFAULT 10,
    "maxPlayers" INTEGER NOT NULL DEFAULT 14,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "drawnTeamsJson" JSONB,
    "totalCostCents" INTEGER NOT NULL DEFAULT 0,
    "exemptGoalkeepers" BOOLEAN NOT NULL DEFAULT true,
    "treasurerUserId" TEXT,
    "treasurerPixKey" TEXT,
    "treasurerName" TEXT,
    "treasurerCity" TEXT,
    "treasurerWhatsapp" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable: match_attendances
CREATE TABLE IF NOT EXISTS "match_attendances" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "attendanceStatus" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "confirmedAt" TIMESTAMP(3),
    "isExempt" BOOLEAN NOT NULL DEFAULT false,
    "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "confirmedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "match_attendances_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "match_attendances_matchId_playerId_key" ON "match_attendances"("matchId", "playerId");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "matches" ADD CONSTRAINT "matches_peladaId_fkey" FOREIGN KEY ("peladaId") REFERENCES "peladas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "matches" ADD CONSTRAINT "matches_treasurerUserId_fkey" FOREIGN KEY ("treasurerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "match_attendances" ADD CONSTRAINT "match_attendances_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "match_attendances" ADD CONSTRAINT "match_attendances_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
