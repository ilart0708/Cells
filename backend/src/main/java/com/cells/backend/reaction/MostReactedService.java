package com.cells.backend.reaction;

import com.cells.backend.common.ResourceNotFoundException;
import com.cells.backend.devotion.DevotionRepository;
import com.cells.backend.participation.DevotionSubmission;
import com.cells.backend.participation.DevotionSubmissionRepository;
import com.cells.backend.room.RoomMemberRepository;
import com.cells.backend.room.RoomMemberResponse;
import com.cells.backend.room.RoomRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * For the leader writing a group summary: the parts of the members' answers that were reacted to most. The leader
 * can already read every answer, so this shows nothing new about who wrote what; it only ranks what was reacted to.
 * Who reacted is never part of it.
 */
@Service
public class MostReactedService {

    static final int LIMIT = 5;

    private final RoomRepository roomRepository;
    private final DevotionRepository devotionRepository;
    private final DevotionSubmissionRepository submissionRepository;
    private final PassageReactionRepository passageRepository;
    private final RoomMemberRepository roomMemberRepository;

    public MostReactedService(RoomRepository roomRepository, DevotionRepository devotionRepository,
                              DevotionSubmissionRepository submissionRepository,
                              PassageReactionRepository passageRepository, RoomMemberRepository roomMemberRepository) {
        this.roomRepository = roomRepository;
        this.devotionRepository = devotionRepository;
        this.submissionRepository = submissionRepository;
        this.passageRepository = passageRepository;
        this.roomMemberRepository = roomMemberRepository;
    }

    @Transactional(readOnly = true)
    public List<MostReactedPassage> top(Long leaderId, Long roomId, Long devotionId) {
        // Another leader's room looks exactly like a room that does not exist.
        roomRepository.findByIdAndLeaderId(roomId, leaderId)
                .orElseThrow(() -> new ResourceNotFoundException("Room not found."));
        devotionRepository.findByIdAndRoomId(devotionId, roomId)
                .orElseThrow(() -> new ResourceNotFoundException("Devotion not found."));

        // answer -> (start, end) -> kind -> count
        Map<Long, Map<List<Integer>, Map<ReactionType, Long>>> counts = new HashMap<>();
        for (Object[] row : passageRepository.countsForDevotion(roomId, devotionId)) {
            counts.computeIfAbsent((Long) row[0], k -> new HashMap<>())
                    .computeIfAbsent(List.of((Integer) row[1], (Integer) row[2]), k -> new EnumMap<>(ReactionType.class))
                    .put((ReactionType) row[3], (Long) row[4]);
        }
        if (counts.isEmpty()) {
            return List.of();
        }

        Map<Long, DevotionSubmission> answers = submissionRepository.findAllById(counts.keySet()).stream()
                .collect(Collectors.toMap(DevotionSubmission::getId, a -> a));
        Map<Long, String> names = new HashMap<>();
        for (RoomMemberResponse member : roomMemberRepository.roster(roomId)) {
            names.put(member.memberId(), member.fullName());
        }

        List<MostReactedPassage> all = new ArrayList<>();
        counts.forEach((submissionId, passages) -> {
            DevotionSubmission answer = answers.get(submissionId);
            if (answer == null) {
                return;
            }
            String content = answer.getContent();
            passages.forEach((range, byType) -> {
                if (range.get(1) > content.length() || range.get(0) >= range.get(1)) {
                    return;
                }
                Map<ReactionType, Long> all4 = new LinkedHashMap<>();
                int total = 0;
                for (ReactionType type : ReactionType.values()) {
                    long n = byType.getOrDefault(type, 0L);
                    all4.put(type, n);
                    total += (int) n;
                }
                all.add(new MostReactedPassage(submissionId, names.getOrDefault(answer.getMemberId(), "A member"),
                        content.substring(range.get(0), range.get(1)), total, all4));
            });
        });
        all.sort(Comparator.comparingInt(MostReactedPassage::total).reversed()
                .thenComparing(MostReactedPassage::submissionId));
        return all.size() > LIMIT ? all.subList(0, LIMIT) : all;
    }
}
