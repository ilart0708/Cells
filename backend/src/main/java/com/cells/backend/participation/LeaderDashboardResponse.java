package com.cells.backend.participation;

import com.cells.backend.room.RoomResponse;

import java.util.List;

/**
 * The leader's home screen in one answer. board is null for a room that could not be checked, so one broken room
 * never hides the others. hasMore is true when the leader has more active rooms than are shown here.
 */
public record LeaderDashboardResponse(List<Entry> rooms, boolean hasMore) {

    public record Entry(RoomResponse room, LeaderBoardResponse board) {
    }
}
