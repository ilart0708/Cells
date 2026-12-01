package com.cells.backend.participation;

import java.time.Duration;
import java.time.Instant;

/** How long an author may fix a mistake in their own answer after sharing it. */
public final class SubmissionEditPolicy {

    public static final Duration WINDOW = Duration.ofMinutes(5);

    private SubmissionEditPolicy() {
    }

    /** Whole seconds left to edit at "now"; 0 when the time is over or the answer was removed by the leader. */
    public static int secondsLeft(DevotionSubmission s, Instant now) {
        if (s.getModeratedAt() != null) {
            return 0;
        }
        long left = Duration.between(now, s.getSubmittedAt().plus(WINDOW)).getSeconds();
        return (int) Math.max(0, left);
    }
}
