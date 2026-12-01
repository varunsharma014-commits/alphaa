-- Google's own listing rating and review count (reviews.list averageRating / totalReviewCount),
-- stored on every sync so a busy listing shows its real numbers, not the newest 50 averaged.
ALTER TABLE "Integration" ADD COLUMN "gmbRating" DOUBLE PRECISION;
ALTER TABLE "Integration" ADD COLUMN "gmbReviewCount" INTEGER;
ALTER TABLE "Integration" ADD COLUMN "gmbRatingAt" TIMESTAMP(3);
