-- Migration: preserve a question's graded status across flag / unflag.
--
--   mysql -u <user> -p <dbname> < migrations/003_fix_flag_status.sql
--
-- The `status` column holds only one value, so flagging a question overwrote
-- its 'correct'/'incorrect' grade with 'flagged'. On unflag the old code could
-- not tell the two apart and guessed 'correct' whenever any answer existed,
-- silently turning wrong answers into right ones. This column remembers the
-- grade that was in effect when the question was flagged so unflag can restore
-- it exactly.
ALTER TABLE progress
  ADD COLUMN pre_flag_status ENUM('unseen', 'correct', 'incorrect') NOT NULL DEFAULT 'unseen' AFTER status;

-- Best-effort backfill for rows that are currently flagged: if they carry a
-- recorded answer we can no longer know whether it was right or wrong, so leave
-- pre_flag_status at its 'unseen' default (unflag sends them back to review as
-- 'unseen' rather than falsely marking them 'correct').
