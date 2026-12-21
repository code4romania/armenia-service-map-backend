-- AlterEnum
ALTER TYPE "NeedReportEventType" ADD VALUE 'FOLLOWED_UP_OUTSIDE';

-- AlterTable
ALTER TABLE "need_reports" ADD COLUMN     "followed_up_outside" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "followed_up_outside_at" TIMESTAMP(3);
