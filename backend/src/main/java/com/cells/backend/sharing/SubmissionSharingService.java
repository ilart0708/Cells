package com.cells.backend.sharing;

import com.cells.backend.common.BusinessRuleException;
import com.cells.backend.common.ResourceNotFoundException;
import com.cells.backend.devotion.Devotion;
import com.cells.backend.devotion.DevotionRepository;
import com.cells.backend.devotion.DevotionStatus;
import com.cells.backend.participation.DevotionSubmission;
import com.cells.backend.participation.DevotionSubmissionRepository;
import com.cells.backend.participation.Highlights;
import com.cells.backend.participation.ShareTokens;
import com.cells.backend.room.RoomMemberRepository;
import com.cells.backend.room.RoomStatus;
import com.cells.backend.user.UserRepository;
import com.cells.backend.user.UserStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.regex.Pattern;

/**
 * Lets the author of an answer allow or stop sharing it outside CELLS, and serves the public, anonymous story page.
 *
 * <p>Only the author can change the choice, and an answer the leader removed can never be shared. Switching it off
 * deletes the link key, so the public page stops working at once; switching it on again makes a new key.
 */
@Service
public class SubmissionSharingService {

    // Keys are 43 URL-safe characters; anything else cannot be one of ours.
    private static final Pattern TOKEN_FORMAT = Pattern.compile("^[A-Za-z0-9_-]{20,64}$");

    private final DevotionSubmissionRepository submissionRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final DevotionRepository devotionRepository;
    private final UserRepository userRepository;

    public SubmissionSharingService(DevotionSubmissionRepository submissionRepository,
                                    RoomMemberRepository roomMemberRepository,
                                    DevotionRepository devotionRepository,
                                    UserRepository userRepository) {
        this.submissionRepository = submissionRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.devotionRepository = devotionRepository;
        this.userRepository = userRepository;
    }

    /** "Allow sharing outside CELLS": harmless if it is already on (the same link stays). */
    @Transactional
    public SharingResponse allow(Long memberId, Long roomId, Long submissionId) {
        // Someone who is no longer in the room cannot start sharing; looks like the answer does not exist.
        if (roomMemberRepository.findRoomOf(memberId, roomId, RoomStatus.ACTIVE).isEmpty()) {
            throw answerNotFound();
        }
        DevotionSubmission submission = ownAnswer(memberId, roomId, submissionId);
        if (submission.getModeratedAt() != null) {
            throw new BusinessRuleException("This answer was removed, so it can’t be shared.");
        }
        submission.enableSharing(ShareTokens.newToken());
        return new SharingResponse(submission.isAllowPublicShare(), submission.getShareToken());
    }

    /** "Stop sharing": the link stops working at once. Harmless if it was already off, and always allowed to the author. */
    @Transactional
    public SharingResponse stop(Long memberId, Long roomId, Long submissionId) {
        DevotionSubmission submission = ownAnswer(memberId, roomId, submissionId);
        submission.disableSharing();
        return new SharingResponse(false, null);
    }

    /** The anonymous page behind a story's QR code. Every reason for "not available" looks the same from outside. */
    @Transactional(readOnly = true)
    public PublicStoryResponse publicStory(String token) {
        if (token == null || !TOKEN_FORMAT.matcher(token).matches()) {
            throw storyNotFound();
        }
        DevotionSubmission submission = submissionRepository.findByShareToken(token)
                .filter(DevotionSubmission::isAllowPublicShare)
                .filter(s -> s.getModeratedAt() == null)
                .orElseThrow(SubmissionSharingService::storyNotFound);
        // A disabled or deleted account's answers are no longer shown anywhere.
        userRepository.findById(submission.getMemberId())
                .filter(user -> user.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(SubmissionSharingService::storyNotFound);
        Devotion devotion = devotionRepository.findById(submission.getDevotionId())
                .filter(d -> d.getStatus() == DevotionStatus.ACTIVE)
                .orElseThrow(SubmissionSharingService::storyNotFound);

        String reference = devotion.getBibleBook().reference(
                devotion.getChapter(), devotion.getVerseStart(), devotion.getVerseEnd());
        return new PublicStoryResponse(reference, submission.getTakeaway(), submission.getContent(),
                Highlights.decode(submission.getHighlights()));
    }

    // Another person's answer, or one in another room, looks exactly like an answer that does not exist.
    private DevotionSubmission ownAnswer(Long memberId, Long roomId, Long submissionId) {
        return submissionRepository.findByIdForUpdate(submissionId)
                .filter(s -> s.getRoomId().equals(roomId) && s.getMemberId().equals(memberId))
                .orElseThrow(SubmissionSharingService::answerNotFound);
    }

    private static ResourceNotFoundException answerNotFound() {
        return new ResourceNotFoundException("Answer not found.");
    }

    private static ResourceNotFoundException storyNotFound() {
        return new ResourceNotFoundException("This story is no longer available.");
    }
}
