

-- CreateTable
CREATE TABLE "quit_followup" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "checkpoint" INTEGER NOT NULL,
    "answer" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quit_followup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "quit_followup_userId_attempt_checkpoint_key" ON "quit_followup"("userId", "attempt", "checkpoint");

