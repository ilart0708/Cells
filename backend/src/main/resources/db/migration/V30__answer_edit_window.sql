-- A member may fix a mistake in their own answer for a few minutes after sharing it (see SubmissionEditService).
-- edited_at is set when the text was changed, so other members can see that the answer was edited. NULL = never.
ALTER TABLE devotion_submissions ADD COLUMN edited_at TIMESTAMPTZ;
