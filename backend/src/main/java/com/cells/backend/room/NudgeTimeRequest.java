package com.cells.backend.room;

/** time is "HH:mm" (for example "18:00"); null turns the reminder off. */
public record NudgeTimeRequest(String time) {
}
