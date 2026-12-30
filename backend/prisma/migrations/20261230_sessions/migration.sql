CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "proId" TEXT NOT NULL,
    "startsAt" TEXT NOT NULL,
    "endsAt" TEXT NOT NULL,
    "breaks" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Session_proId_idx" ON "Session"("proId");

ALTER TABLE "Session" ADD CONSTRAINT "Session_proId_fkey" FOREIGN KEY ("proId") REFERENCES "ProProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
