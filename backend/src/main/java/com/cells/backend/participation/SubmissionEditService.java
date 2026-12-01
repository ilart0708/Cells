package com.cells.backend.participation;

import com.cells.backend.common.BusinessRuleException;
import com.cells.backend.common.ResourceNotFoundException;
import com.cells.backend.reaction.PassageReactionRepository;
import com.cells.backend.room.RoomMemberRepository;
import com.cells.backend.room.RoomStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

/**
 * "Fix a mistake": the author may change their own answer for {@link SubmissionEditPolicy#WINDOW} after sharing it.
 * Nothing else moves: the turn order, EXP, notifications and the sharing choice (and its link) stay as they were, and
 * the public page shows the corrected text. Reactions to selected parts are cleared when the text changes, because their
 * positions would no longer match. Whole-answer reactions stay.
 */
@Service
public class SubmissionEditService {

    private final RoomMemberRepository roomMemberRepository;
    private final DevotionSubmissionRepository submissionRepository;
    private final PassageReactionRepository passageReactionRepository;
    private final Clock clock;

    public SubmissionEditService(RoomMemberRepository roomMemberRepository,
                                 DevotionSubmissionRepository submissionRepository,
                                 PassageReactionRepository passageReactionRepository, Clock clock) {
        this.roomMemberRepository = roomMemberRepository;
        this.submissionRepository = submissionRepository;
        this.passageReactionRepository = passageReactionRepository;
        this.clock = clock;
    }

    @Transactional
    public SubmissionResponse edit(Long memberId, Long roomId, Long submissionId, String rawContent,
                                   String rawTakeaway, List<HighlightRange> rawHighlights) {
        // A room the member is not in (or no longer in, or that is archived) looks like it does not exist.
        if (roomMemberRepository.findRoomOf(memberId, roomId, RoomStatus.ACTIVE).isEmpty()) {
            throw notFound();
        }
        // Locked, so an edit, a sharing switch and a leader's removal take turns.
        DevotionSubmission answer = submissionRepository.findByIdForUpdate(submissionId)
                .filter(s -> s.getRoomId().equals(roomId) && s.getMemberId().equals(memberId))
                .orElseThrow(SubmissionEditService::notFound);

        Instant now = clock.instant();
        if (answer.getModeratedAt() != null) {
            throw new BusinessRuleException("This answer was removed by the leader, so it can’t be changed.");
        }
        if (SubmissionEditPolicy.secondsLeft(answer, now) <= 0) {
            throw new BusinessRuleException("The time to fix a mistake is over. An answer can be changed for "
                    + SubmissionEditPolicy.WINDOW.toMinutes() + " minutes after you share it.");
        }

        String content = rawContent.strip();
        String takeaway = (rawTakeaway == null || rawTakeaway.isBlank()) ? null : rawTakeaway.strip();
        String highlights = Highlights.encode(Highlights.validated(rawHighlights, content.length()));

        boolean textChanged = !content.equals(answer.getContent());
        if (!textChanged && java.util.Objects.equals(takeaway, answer.getTakeaway())
                && java.util.Objects.equals(highlights, answer.getHighlights())) {
            return SubmissionResponse.from(answer, now); // nothing changed: not marked as edited
        }
        if (textChanged) {
            passageReactionRepository.deleteForSubmission(answer.getId());
        }
        answer.edit(content, takeaway, highlights, now);
        return SubmissionResponse.from(answer, now);
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("Answer not found.");
    }
}
