
-- Drop and recreate leaderboard view with proper joins
DROP VIEW IF EXISTS public.leaderboard;

CREATE OR REPLACE VIEW public.leaderboard AS
SELECT
  p.user_id,
  p.name,
  p.department,
  p.avatar_url,
  COALESCE(cs.problems_solved, 0) AS problems_solved,
  COALESCE(cs.coding_score, 0) + COALESCE(ta.test_score, 0) AS total_score,
  COALESCE(cs.problems_solved, 0) + COALESCE(ta.tests_taken, 0) AS activity_count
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

-- Create RPC for safe dashboard stats (avoids direct test_attempts query from frontend)
CREATE OR REPLACE FUNCTION public.get_user_dashboard_stats(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result json;
BEGIN
  SELECT json_build_object(
    'problems_solved', (
      SELECT COUNT(DISTINCT problem_id)
      FROM coding_submissions
      WHERE user_id = p_user_id AND status = 'accepted'
    ),
    'tests_completed', (
      SELECT COUNT(*)
      FROM test_attempts
      WHERE user_id = p_user_id AND completed_at IS NOT NULL
    ),
    'speech_sessions', (
      SELECT COUNT(*)
      FROM speech_sessions
      WHERE user_id = p_user_id
    )
  ) INTO result;
  RETURN result;
END;
$$;
