package com.cells.backend.reaction;

import com.cells.backend.common.BusinessRuleException;
import com.cells.backend.common.ResourceNotFoundException;
import com.cells.backend.participation.DevotionSubmission;
import com.cells.backend.participation.DevotionSubmissionRepository;
import com.cells.backend.room.RoomMemberRepository;
import com.cells.backend.room.RoomStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Reactions to a selected passage of a fellow member's shared answer. The same rules as reacting to the whole answer
 * (room member, not your own answer, not a removed answer, only after you could read the answers), plus: the passage
 * must lie inside the answer text and contain some text, it is at most {@value #MAX_LENGTH} characters, and one
 * person reacts to at most {@value #MAX_PER_ANSWER} passages of one answer. Counts are shown, who reacted is not.
 */
@Service
public class PassageReactionService {

    static final int MAX_PER_ANSWER = 3;
    static final int MAX_LENGTH = 300;

    private final PassageReactionRepository repository;
    private final DevotionSubmissionRepository submissionRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final ReactionService reactionService;

    public PassageReactionService(PassageReactionRepository repository,
                                  DevotionSubmissionRepository submissionRepository,
                                  RoomMemberRepository roomMemberRepository,
                                  ReactionService reactionService) {
        this.repository = repository;
        this.submissionRepository = submissionRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.reactionService = reactionService;
    }

    @Transactional
    public List<PassageReactionSummary> react(Long memberId, Long roomId, Long submissionId, int start, int end,
                                              ReactionType type) {
        DevotionSubmission submission = reactionService.checkedForMember(memberId, roomId, submissionId);
        // Lock the answer so two quick taps cannot get past the limit together.
        submissionRepository.findByIdForUpdate(submissionId)
                .orElseThrow(() -> new ResourceNotFoundException("Answer not found."));

        String content = submission.getContent();
        if (start < 0 || end <= start || end > content.length() || content.substring(start, end).isBlank()) {
            throw new BusinessRuleException("Please select some of the text.");
        }
        if (end - start > MAX_LENGTH) {
            throw new BusinessRuleException("Please select a shorter passage (up to " + MAX_LENGTH + " characters).");
        }
        boolean changingMind = repository.existsMine(submissionId, memberId, start, end);
        if (!changingMind && repository.countMine(submissionId, memberId) >= MAX_PER_ANSWER) {
            throw new BusinessRuleException(
                    "You can react to up to " + MAX_PER_ANSWER + " passages of one answer. Remove one first.");
        }
        repository.upsert(submissionId, roomId, memberId, start, end, type.name());
        return summaries(memberId, List.of(submissionId)).getOrDefault(submissionId, List.of());
    }

    @Transactional
    public List<PassageReactionSummary> remove(Long memberId, Long roomId, Long submissionId, int start, int end) {
        reactionService.checkedForMember(memberId, roomId, submissionId);
        repository.deleteMine(submissionId, memberId, start, end);
        return summaries(memberId, List.of(submissionId)).getOrDefault(submissionId, List.of());
    }

    /** The author reads the passages of their own answer; anyone else needs the usual right to read it. */
    @Transactional(readOnly = true)
    public List<PassageReactionSummary> list(Long memberId, Long roomId, Long submissionId) {
        if (roomMemberRepository.findRoomOf(memberId, roomId, RoomStatus.ACTIVE).isEmpty()) {
            throw new ResourceNotFoundException("Room not found.");
        }
        DevotionSubmission submission = submissionRepository.findById(submissionId)
                .filter(s -> s.getRoomId().equals(roomId))
                .orElseThrow(() -> new ResourceNotFoundException("Answer not found."));
        if (!submission.getMemberId().equals(memberId)) {
            reactionService.checkedForMember(memberId, roomId, submissionId);
        }
        if (submission.getModeratedAt() != null) {
            return List.of();
        }
        return summaries(memberId, List.of(submissionId)).getOrDefault(submissionId, List.of());
    }

    /** Passages for many answers at once (no query per answer), in text order. */
    @Transactional(readOnly = true)
    public Map<Long, List<PassageReactionSummary>> summaries(Long userId, Collection<Long> submissionIds) {
        Map<Long, List<PassageReactionSummary>> result = new HashMap<>();
        if (submissionIds.isEmpty()) {
            return result;
        }
        // answer -> (start, end) -> kind -> count
        Map<Long, Map<List<Integer>, Map<ReactionType, Long>>> counts = new HashMap<>();
        for (Object[] row : repository.countsFor(submissionIds)) {
            counts.computeIfAbsent((Long) row[0], k -> new HashMap<>())
                    .computeIfAbsent(List.of((Integer) row[1], (Integer) row[2]), k -> new EnumMap<>(ReactionType.class))
                    .put((ReactionType) row[3], (Long) row[4]);
        }
        Map<Long, Map<List<Integer>, ReactionType>> mine = new HashMap<>();
        for (PassageReaction reaction : repository.mineFor(submissionIds, userId)) {
            mine.computeIfAbsent(reaction.getSubmissionId(), k -> new HashMap<>())
                    .put(List.of(reaction.getStartOffset(), reaction.getEndOffset()), reaction.getType());
        }
        counts.forEach((submissionId, passages) -> {
            List<PassageReactionSummary> list = new ArrayList<>();
            passages.forEach((range, byType) -> {
                Map<ReactionType, Long> all = new LinkedHashMap<>();
                for (ReactionType type : ReactionType.values()) {
                    all.put(type, byType.getOrDefault(type, 0L));
                }
                list.add(new PassageReactionSummary(range.get(0), range.get(1), all,
                        mine.getOrDefault(submissionId, Map.of()).get(range)));
            });
            list.sort(Comparator.comparingInt(PassageReactionSummary::start).thenComparingInt(PassageReactionSummary::end));
            result.put(submissionId, list);
        });
        return result;
    }
}
