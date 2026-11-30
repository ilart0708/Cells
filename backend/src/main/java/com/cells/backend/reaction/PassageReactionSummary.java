package com.cells.backend.reaction;

import java.util.Map;

/** One reacted-to passage of an answer: its position, how many reacted with each kind, and the caller's own choice. */
public record PassageReactionSummary(int start, int end, Map<ReactionType, Long> counts, ReactionType mine) {
}
