package com.cells.backend.reaction;

import java.util.Map;

/** One passage members reacted to: what it says, who wrote it, and how many reacted with each kind. */
public record MostReactedPassage(Long submissionId, String authorName, String text, int total,
                                 Map<ReactionType, Long> counts) {
}
