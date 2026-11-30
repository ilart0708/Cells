-- The author of an answer can allow other members to share it outside CELLS as an image story, with a QR code that
-- opens a public, anonymous page (passage, takeaway and answer; never a name, room or church).
--   allow_public_share: the author's choice, off by default, and switchable again at any time. Existing answers stay off.
--   share_token:        random, unguessable, created when sharing is switched on and removed when it is switched off,
--                       so a switched-off link stops working at once. A new "on" makes a new token.
-- A leader removing a reported answer clears both (see DevotionSubmission.moderate), and deleting the account deletes
-- the row, so the link dies with the answer.
ALTER TABLE devotion_submissions
    ADD COLUMN allow_public_share BOOLEAN     NOT NULL DEFAULT FALSE,
    ADD COLUMN share_token        VARCHAR(64);

-- The two columns can never disagree: a token exists exactly when sharing is allowed.
ALTER TABLE devotion_submissions
    ADD CONSTRAINT chk_submissions_share_token
        CHECK (allow_public_share = (share_token IS NOT NULL));

-- One answer per token; the public page finds the answer by this index.
CREATE UNIQUE INDEX uq_submissions_share_token ON devotion_submissions (share_token) WHERE share_token IS NOT NULL;
