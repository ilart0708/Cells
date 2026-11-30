package com.cells.backend.reaction;

import jakarta.persistence.*;

import java.time.Instant;

/** One person's reaction to one passage of a shared answer. */
@Entity
@Table(name = "passage_reactions")
public class PassageReaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "submission_id", nullable = false)
    private Long submissionId;

    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "start_offset", nullable = false)
    private int startOffset;

    @Column(name = "end_offset", nullable = false)
    private int endOffset;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ReactionType type;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected PassageReaction() {
        // required by JPA
    }

    public Long getSubmissionId() { return submissionId; }
    public int getStartOffset() { return startOffset; }
    public int getEndOffset() { return endOffset; }
    public ReactionType getType() { return type; }
}
