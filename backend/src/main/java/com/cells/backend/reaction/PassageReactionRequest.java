package com.cells.backend.reaction;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** start included, end excluded: character positions in the answer text. */
public record PassageReactionRequest(
        @NotNull(message = "Please select a passage.") @Min(value = 0, message = "Please select a passage.") Integer start,
        @NotNull(message = "Please select a passage.") @Min(value = 1, message = "Please select a passage.") Integer end,
        @NotNull(message = "Please choose a reaction.") ReactionType type) {
}
