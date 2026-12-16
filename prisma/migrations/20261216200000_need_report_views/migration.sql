-- CreateTable
CREATE TABLE "need_report_views" (
    "id" TEXT NOT NULL,
    "need_report_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "first_viewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_viewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "view_count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "need_report_views_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "need_report_views_need_report_id_idx" ON "need_report_views"("need_report_id");

-- CreateIndex
CREATE UNIQUE INDEX "need_report_views_need_report_id_user_id_key" ON "need_report_views"("need_report_id", "user_id");

-- AddForeignKey
ALTER TABLE "need_report_views" ADD CONSTRAINT "need_report_views_need_report_id_fkey" FOREIGN KEY ("need_report_id") REFERENCES "need_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "need_report_views" ADD CONSTRAINT "need_report_views_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "need_report_views" ADD CONSTRAINT "need_report_views_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

