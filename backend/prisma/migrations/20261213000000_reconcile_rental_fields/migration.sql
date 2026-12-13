-- These fields already exist on installations created with Prisma db push.
-- Preserve those values and make migration-only installations match schema.prisma.
ALTER TABLE "Settings" ADD COLUMN IF NOT EXISTS "webhookUrl" TEXT DEFAULT '';
ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "isRepresentative" BOOLEAN NOT NULL DEFAULT false;
