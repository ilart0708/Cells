-- Blocked-chain nudge: when a member who is next in line has not shared, everyone after them is stuck. At a time the
-- leader chooses, the leader gets a phone push naming that member and how many are waiting.
--   rooms.chain_nudge_time:       the time of day (platform time zone) for that push; NULL = off.
--                                 Existing and new rooms start at 18:00. A push is sent only when someone is
--                                 actually stuck, at most once per room per day.
--   notifications.blocked_member_id / waiting_count: what the message says, fixed when it is queued so a late
--                                 retry never describes a line that has since moved.
ALTER TABLE rooms ADD COLUMN chain_nudge_time TIME DEFAULT TIME '18:00';

ALTER TABLE notifications
    ADD COLUMN blocked_member_id BIGINT,
    ADD COLUMN waiting_count     INT;

ALTER TABLE notifications DROP CONSTRAINT chk_notifications_type;
ALTER TABLE notifications ADD CONSTRAINT chk_notifications_type
    CHECK (type IN ('DEVOTION_OPEN', 'YOUR_TURN', 'SUMMARY_POSTED', 'REFLECTION_POSTED', 'ANSWER_REACTED',
                    'CHAIN_BLOCKED'));
