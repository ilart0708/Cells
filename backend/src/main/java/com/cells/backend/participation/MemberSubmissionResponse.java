package com.cells.backend.participation;

import com.cells.backend.reaction.PassageReactionSummary;
import com.cells.backend.reaction.ReactionSummary;

import java.time.Instant;
import java.util.List;

/**
 * A fellow member's answer: no email and no member ids (id is the answer's own id, used to report it). participationNumber is null for someone who has left the room.
 * shareToken is set only when the author allowed sharing outside CELLS (and the answer was not removed); allowSharing
 * says the same in plain form, so the screen can tell "the author keeps this inside CELLS" from "not loaded".
 * edited says the author fixed a mistake after sharing (it never shows what changed).
 * passages are the parts of the answer that members reacted to (counts only, never who); empty for a removed answer.
 */
public record MemberSubmissionResponse(
        Long id, Integer participationNumber, String fullName, String content, String takeaway,
        List<HighlightRange> highlights, Instant submittedAt, boolean you, boolean removed,
        ReactionSummary reactions, boolean allowSharing, String shareToken,
        List<PassageReactionSummary> passages, boolean edited) {
}
