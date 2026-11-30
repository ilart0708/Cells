-- A member selects a passage inside a fellow member's shared answer and reacts to just that part.
-- start_offset / end_offset are character positions in the answer text (start included, end excluded), the same way
-- the author's own highlights are stored. Counts are shown; who reacted is not. Rows disappear with the answer
-- or the account.
CREATE TABLE passage_reactions (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    submission_id BIGINT      NOT NULL REFERENCES devotion_submissions (id) ON DELETE CASCADE,
    room_id       BIGINT      NOT NULL REFERENCES rooms (id),
    user_id       BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    start_offset  INTEGER     NOT NULL,
    end_offset    INTEGER     NOT NULL,
    type          VARCHAR(20) NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_passage_reactions_type CHECK (type IN ('AMEN', 'ENCOURAGED', 'HELPFUL', 'PRAYING')),
    CONSTRAINT chk_passage_reactions_range CHECK (start_offset >= 0 AND end_offset > start_offset)
);

-- One reaction per person per passage (they can change their mind).
CREATE UNIQUE INDEX uq_passage_reactions_user_range
    ON passage_reactions (submission_id, user_id, start_offset, end_offset);
