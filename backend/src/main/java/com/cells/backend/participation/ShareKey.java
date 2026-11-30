package com.cells.backend.participation;

/** The public link key of one answer whose author allowed sharing outside CELLS. */
public record ShareKey(Long submissionId, String shareToken) {
}
