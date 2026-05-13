ALTER TABLE "clients"
  ADD COLUMN "portal_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "portal_password_hash" VARCHAR(255),
  ADD COLUMN "portal_last_login_at" TIMESTAMPTZ,
  ADD COLUMN "portal_invite_token" VARCHAR(64),
  ADD COLUMN "portal_invite_expires" TIMESTAMPTZ;

CREATE UNIQUE INDEX "clients_portal_invite_token_key"
  ON "clients"("portal_invite_token")
  WHERE "portal_invite_token" IS NOT NULL;
