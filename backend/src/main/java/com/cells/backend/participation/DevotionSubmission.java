package com.cells.backend.participation;

import jakarta.persistence.*;

import java.time.Instant;

/**
 * A member's written understanding. Final once saved, except that the author may fix a mistake for a few minutes
 * (see SubmissionEditPolicy) and that a leader can remove the text after a report.
 */
@Entity
@Table(name = "devotion_submissions")
public class DevotionSubmission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "devotion_id", nullable = false)
    private Long devotionId;

    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @Column(name = "member_id", nullable = false)
    private Long memberId;

    @Column(nullable = false, length = 2000)
    private String content;

    /** Optional one-line key point, written with the answer. */
    @Column(length = 200)
    private String takeaway;

    /** Marked passages of the content, "start-end,start-end". */
    @Column(length = 100)
    private String highlights;

    /** The author's choice: other members may share this answer outside CELLS (anonymous image story and public page). */
    @Column(name = "allow_public_share", nullable = false)
    private boolean allowPublicShare;

    /** Random link key of the public page; present exactly while allowPublicShare is true. */
    @Column(name = "share_token", length = 64)
    private String shareToken;

    @Column(name = "submitted_at", nullable = false, updatable = false)
    private Instant submittedAt = Instant.now();

    /** When the author last changed the text inside the edit window; null if never. */
    @Column(name = "edited_at")
    private Instant editedAt;

    @Column(name = "moderated_at")
    private Instant moderatedAt;

    /** What replaces the text of an answer the leader removed after a report. */
    public static final String REMOVED_TEXT = "This answer was removed by the leader.";

    protected DevotionSubmission() {
        // required by JPA
    }

    public DevotionSubmission(Long devotionId, Long roomId, Long memberId, String content) {
        this.devotionId = devotionId;
        this.roomId = roomId;
        this.memberId = memberId;
        this.content = content;
    }

    public DevotionSubmission(Long devotionId, Long roomId, Long memberId, String content,
                              String takeaway, String highlights) {
        this(devotionId, roomId, memberId, content);
        this.takeaway = takeaway;
        this.highlights = highlights;
    }

    /** Used when the author ticks "Allow sharing outside CELLS" while submitting; shareToken is the new random key. */
    public DevotionSubmission(Long devotionId, Long roomId, Long memberId, String content,
                              String takeaway, String highlights, String shareToken) {
        this(devotionId, roomId, memberId, content, takeaway, highlights);
        if (shareToken != null) {
            enableSharing(shareToken);
        }
    }

    public Long getId() { return id; }
    public Long getDevotionId() { return devotionId; }
    public Long getRoomId() { return roomId; }
    public Long getMemberId() { return memberId; }
    public String getContent() { return content; }
    public String getTakeaway() { return takeaway; }
    public String getHighlights() { return highlights; }
    public boolean isAllowPublicShare() { return allowPublicShare; }
    public String getShareToken() { return shareToken; }
    public Instant getSubmittedAt() { return submittedAt; }
    public Instant getModeratedAt() { return moderatedAt; }
    public Instant getEditedAt() { return editedAt; }

    /** The author fixes a mistake. The sharing choice and the link stay as they are. */
    public void edit(String newContent, String newTakeaway, String newHighlights, Instant now) {
        this.content = newContent;
        this.takeaway = newTakeaway;
        this.highlights = newHighlights;
        this.editedAt = now;
    }

    /** Switches public sharing on. A token that is already set is kept, so the link does not change. */
    public void enableSharing(String newToken) {
        if (this.shareToken == null) {
            this.shareToken = newToken;
        }
        this.allowPublicShare = true;
    }

    /** Switches public sharing off and forgets the link, so it stops working at once. */
    public void disableSharing() {
        this.allowPublicShare = false;
        this.shareToken = null;
    }

    /** Removes the text only. The row stays, so participation and EXP are unchanged. The public link dies too. */
    public void moderate(Instant now) {
        this.content = REMOVED_TEXT;
        this.takeaway = null;
        this.highlights = null;
        disableSharing();
        this.moderatedAt = now;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof DevotionSubmission other)) return false;
        return id != null && id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return getClass().hashCode();
    }
}