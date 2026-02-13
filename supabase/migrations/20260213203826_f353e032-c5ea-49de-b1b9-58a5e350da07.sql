
-- Fix: Make leaderboard view use SECURITY INVOKER (default, safer)
DROP VIEW IF EXISTS public.leaderboard;

CREATE VIEW public.leaderboard
WITH (security_invoker = true)
AS
SELECT
  p.user_id,
  p.name,
  p.department,
  p.avatar_url,
  COALESCE(cs.problems_solved, 0)::bigint AS problems_solved,
  (COALESCE(cs.coding_score, 0) + COALESCE(ta.test_score, 0))::bigint AS total_score,
  (COALESCE(cs.problems_solved, 0) + COALESCE(ta.tests_taken, 0))::bigint AS activity_count
FROM profiles p
LEFT JOIN (
  SELECT
    user_id,
    COUNT(DISTINCT problem_id) AS problems_solved,
    COUNT(DISTINCT problem_id) * 10 AS coding_score
  FROM coding_submissions
  WHERE status = 'accepted'
  GROUP BY user_id
) cs ON cs.user_id = p.user_id
LEFT JOIN (
  SELECT
    user_id,
    COUNT(*) AS tests_taken,
    SUM(COALESCE(score, 0)) AS test_score
  FROM test_attempts
  WHERE completed_at IS NOT NULL
  GROUP BY user_id
) ta ON ta.user_id = p.user_id
ORDER BY total_score DESC;
