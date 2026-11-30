package com.cells.backend.sharing;

/** The author's sharing choice for one answer. shareToken is the key of the public page, present exactly while allowSharing is true. */
public record SharingResponse(boolean allowSharing, String shareToken) {
}
