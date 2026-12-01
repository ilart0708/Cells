package com.cells.backend.room;

/** The leader's "line is stuck" reminder time as "HH:mm" in the platform time zone, or null when it is off. */
public record NudgeTimeResponse(String time) {
}
