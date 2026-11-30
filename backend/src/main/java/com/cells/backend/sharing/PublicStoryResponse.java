package com.cells.backend.sharing;

import com.cells.backend.participation.HighlightRange;

import java.util.List;

/**
 * What the public story page shows. Deliberately nothing about who wrote it or where: no name, no room, no church,
 * no leader and no date. reference is the passage as text (for example "Psalm 42:5"); the Bible text itself is not
 * stored or shown.
 */
public record PublicStoryResponse(String reference, String takeaway, String content, List<HighlightRange> highlights) {
}
