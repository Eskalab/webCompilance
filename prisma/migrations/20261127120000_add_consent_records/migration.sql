-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "consent_ads_meta_at" TIMESTAMP(3),
ADD COLUMN     "consent_data_at" TIMESTAMP(3),
ADD COLUMN     "consent_text_version" TEXT,
ADD COLUMN     "cookie_consent_id" TEXT;

-- CreateTable
CREATE TABLE "cookie_consents" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "necessary" BOOLEAN NOT NULL DEFAULT true,
    "analytics" BOOLEAN NOT NULL,
    "marketing" BOOLEAN NOT NULL,
    "preferences" BOOLEAN NOT NULL,
    "locale" TEXT,
    "client_timestamp" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cookie_consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cookie_consents_created_at_idx" ON "cookie_consents"("created_at");
