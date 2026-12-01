package com.cells.backend.participation;

import java.time.Instant;
import java.util.List;

/**
 * The author's own answer. shareToken is the key of the public page and is present exactly while allowSharing is true.
 * editSecondsLeft is how long the author may still fix a mistake (0 = no longer); editedAt is set once the text was changed.
 */
public record SubmissionResponse(
        Long id, Long devotionId, String content, String takeaway, List<HighlightRange> highlights,
        Instant submittedAt, boolean allowSharing, String shareToken, int editSecondsLeft, Instant editedAt) {

    public static SubmissionResponse from(DevotionSubmission s, Instant now) {
        return new SubmissionResponse(s.getId(), s.getDevotionId(), s.getContent(), s.getTakeaway(),
                Highlights.decode(s.getHighlights()), s.getSubmittedAt(), s.isAllowPublicShare(), s.getShareToken(),
                SubmissionEditPolicy.secondsLeft(s, now), s.getEditedAt());
    }
}
