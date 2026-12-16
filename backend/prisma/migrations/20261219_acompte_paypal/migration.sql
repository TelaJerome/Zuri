-- AlterTable
ALTER TABLE "ProProfile" ADD COLUMN     "depositEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "paypalMe" TEXT,
ADD COLUMN     "depositValue" DOUBLE PRECISION,
ADD COLUMN     "depositPercent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "depositHours" INTEGER NOT NULL DEFAULT 24,
ADD COLUMN     "depositTerms" TEXT;

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "depositAmount" DOUBLE PRECISION,
ADD COLUMN     "depositDueAt" TIMESTAMP(3),
ADD COLUMN     "depositTerms" TEXT;
