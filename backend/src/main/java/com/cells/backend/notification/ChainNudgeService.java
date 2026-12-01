package com.cells.backend.notification;

import com.cells.backend.devotion.Devotion;
import com.cells.backend.devotion.DevotionRepository;
import com.cells.backend.devotion.DevotionStatus;
import com.cells.backend.participation.ParticipationBoardService;
import com.cells.backend.participation.ParticipationRules.Result;
import com.cells.backend.participation.ParticipationStatus;
import com.cells.backend.room.Room;
import com.cells.backend.room.RoomMemberRepository;
import com.cells.backend.room.RoomMemberResponse;
import com.cells.backend.room.RoomRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

/**
 * Finds rooms whose "line is stuck" reminder time has come and queues one push to each room's leader. It only
 * speaks when someone really is stuck: today's devotion is open, one member is next in line and has not shared,
 * and at least one member is waiting behind them. A leader who exempts the blocker, or a blocker who shares,
 * before the reminder time gets nothing.
 */
@Service
public class ChainNudgeService {

    private static final Logger log = LoggerFactory.getLogger(ChainNudgeService.class);

    /** A reminder time that has already passed by more than this is skipped for today (no late surprises). */
    static final int WINDOW_HOURS = 3;

    private final RoomRepository roomRepository;
    private final DevotionRepository devotionRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final ParticipationBoardService boardService;
    private final NotificationService notificationService;
    private final Clock clock;

    public ChainNudgeService(RoomRepository roomRepository, DevotionRepository devotionRepository,
                             RoomMemberRepository roomMemberRepository, ParticipationBoardService boardService,
                             NotificationService notificationService, Clock clock) {
        this.roomRepository = roomRepository;
        this.devotionRepository = devotionRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.boardService = boardService;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    /** Called every few minutes. Safe to repeat: the notification's unique key stores each day's nudge once. */
    @Transactional
    public int sendDue() {
        LocalTime now = LocalTime.now(clock);
        LocalTime from = now.isBefore(LocalTime.of(WINDOW_HOURS, 0)) ? LocalTime.MIN : now.minusHours(WINDOW_HOURS);
        LocalDate today = LocalDate.now(clock);
        int sent = 0;
        for (Room room : roomRepository.findDueForChainNudge(from, now)) {
            try {
                if (nudge(room, today)) {
                    sent++;
                }
            } catch (RuntimeException e) {
                log.warn("Chain nudge for room {} failed: {}", room.getId(), e.toString());
            }
        }
        return sent;
    }

    private boolean nudge(Room room, LocalDate today) {
        Optional<Devotion> devotion = devotionRepository.findByRoomIdAndDevotionDateAndStatus(
                room.getId(), today, DevotionStatus.ACTIVE);
        if (devotion.isEmpty()) {
            return false;
        }
        List<RoomMemberResponse> roster = roomMemberRepository.roster(room.getId());
        List<Result> results = boardService.evaluate(roster, room.getId(), devotion.get().getId(), today);

        Result blocker = results.stream()
                .filter(r -> r.status() == ParticipationStatus.ELIGIBLE)
                .findFirst().orElse(null);
        long waiting = results.stream().filter(r -> r.status() == ParticipationStatus.WAITING).count();
        if (blocker == null || waiting == 0) {
            return false;
        }
        notificationService.chainBlocked(room.getLeaderId(), room.getId(), devotion.get().getId(), today,
                blocker.participant().memberId(), (int) waiting);
        return true;
    }
}
