/*
  Warnings:

  - You are about to drop the column `verified_at` on the `payments` table. All the data in the column will be lost.
  - You are about to drop the column `verified_by` on the `payments` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_verified_by_fkey";

-- DropIndex
DROP INDEX "payments_verified_by_idx";

-- AlterTable
ALTER TABLE "payments" DROP COLUMN "verified_at",
DROP COLUMN "verified_by",
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ADD COLUMN     "verifiedBy" TEXT;

-- CreateIndex
CREATE INDEX "payments_verifiedBy_idx" ON "payments"("verifiedBy");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_verifiedBy_fkey" FOREIGN KEY ("verifiedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
