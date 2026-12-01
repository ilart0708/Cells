package com.cells.backend.reaction;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface PassageReactionRepository extends JpaRepository<PassageReaction, Long> {

    @Modifying
    @Query(value = """
            insert into passage_reactions (submission_id, room_id, user_id, start_offset, end_offset, type)
            values (:submissionId, :roomId, :userId, :start, :end, :type)
            on conflict (submission_id, user_id, start_offset, end_offset) do update set type = excluded.type
            """, nativeQuery = true)
    void upsert(@Param("submissionId") Long submissionId, @Param("roomId") Long roomId, @Param("userId") Long userId,
                @Param("start") int start, @Param("end") int end, @Param("type") String type);

    @Modifying
    @Query("""
            delete from PassageReaction r
            where r.submissionId = :submissionId and r.userId = :userId
              and r.startOffset = :start and r.endOffset = :end
            """)
    void deleteMine(@Param("submissionId") Long submissionId, @Param("userId") Long userId,
                    @Param("start") int start, @Param("end") int end);

    @Query("select count(r) from PassageReaction r where r.submissionId = :submissionId and r.userId = :userId")
    long countMine(@Param("submissionId") Long submissionId, @Param("userId") Long userId);

    @Query("""
            select count(r) > 0 from PassageReaction r
            where r.submissionId = :submissionId and r.userId = :userId
              and r.startOffset = :start and r.endOffset = :end
            """)
    boolean existsMine(@Param("submissionId") Long submissionId, @Param("userId") Long userId,
                       @Param("start") int start, @Param("end") int end);

    // Counts per answer, passage and kind. Nobody's id is selected.
    @Query("""
            select r.submissionId, r.startOffset, r.endOffset, r.type, count(r)
            from PassageReaction r
            where r.submissionId in :ids
            group by r.submissionId, r.startOffset, r.endOffset, r.type
            """)
    List<Object[]> countsFor(@Param("ids") Collection<Long> ids);

    @Query("select r from PassageReaction r where r.submissionId in :ids and r.userId = :userId")
    List<PassageReaction> mineFor(@Param("ids") Collection<Long> ids, @Param("userId") Long userId);

    // Counts per answer, passage and kind for one devotion's answers that are still visible (not removed by the leader).
    @Query("""
            select r.submissionId, r.startOffset, r.endOffset, r.type, count(r)
            from PassageReaction r join DevotionSubmission s on s.id = r.submissionId
            where s.devotionId = :devotionId and s.roomId = :roomId and s.moderatedAt is null
            group by r.submissionId, r.startOffset, r.endOffset, r.type
            """)
    List<Object[]> countsForDevotion(@Param("roomId") Long roomId, @Param("devotionId") Long devotionId);

    // The positions of reactions to parts of an answer stop making sense when its text is edited.
    @Modifying
    @Query("delete from PassageReaction r where r.submissionId = :submissionId")
    int deleteForSubmission(@Param("submissionId") Long submissionId);
}
