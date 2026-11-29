package com.cells.backend.participation;

import com.cells.backend.common.PageResponse;
import com.cells.backend.room.RoomFilter;
import com.cells.backend.room.RoomResponse;
import com.cells.backend.room.RoomService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * Today's board for every active room of one leader, in a single request. The browser used to ask for the room list and
 * then one board per room (up to 21 round trips on every refresh, each of them able to wake a sleeping server).
 *
 * The participation rules are not repeated here: every board comes from LeaderParticipationService.board, the one place
 * that decides eligibility, so the dashboard can never disagree with the room screen.
 */
@Service
public class LeaderDashboardService {

    /** Same limit the screen always had. */
    public static final int MAX_ROOMS = 20;

    private static final Logger log = LoggerFactory.getLogger(LeaderDashboardService.class);

    private final RoomService roomService;
    private final LeaderParticipationService participationService;

    public LeaderDashboardService(RoomService roomService, LeaderParticipationService participationService) {
        this.roomService = roomService;
        this.participationService = participationService;
    }

    public LeaderDashboardResponse dashboard(Long leaderId) {
        PageResponse<RoomResponse> page = roomService.list(leaderId, null, RoomFilter.ACTIVE, 0, MAX_ROOMS);
        List<LeaderDashboardResponse.Entry> entries = new ArrayList<>(page.content().size());
        for (RoomResponse room : page.content()) {
            LeaderBoardResponse board = null;
            try {
                board = participationService.board(leaderId, room.id());
            } catch (RuntimeException e) {
                // Same behaviour as before: a room that fails to load is shown without its board, not as a whole-page error.
                log.warn("Dashboard board failed for room {}", room.id(), e);
            }
            entries.add(new LeaderDashboardResponse.Entry(room, board));
        }
        return new LeaderDashboardResponse(entries, page.totalElements() > entries.size());
    }
}
