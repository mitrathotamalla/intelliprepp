
-- Add starter_code to coding_problems
ALTER TABLE public.coding_problems ADD COLUMN IF NOT EXISTS starter_code jsonb DEFAULT '{}'::jsonb;

-- starter_code will be like: {"python": "def solution():\n    pass", "javascript": "function solution() {\n    \n}", "java": "class Solution {\n    \n}", "cpp": "#include <iostream>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}", "c": "#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}"}

-- Add language_id to coding_submissions for Judge0 integration
ALTER TABLE public.coding_submissions ADD COLUMN IF NOT EXISTS language_id integer DEFAULT 63;
-- 63 = JavaScript, 71 = Python, 62 = Java, 54 = C++, 50 = C

-- Add execution_time and memory columns
ALTER TABLE public.coding_submissions ADD COLUMN IF NOT EXISTS execution_time numeric DEFAULT 0;
ALTER TABLE public.coding_submissions ADD COLUMN IF NOT EXISTS memory numeric DEFAULT 0;
ALTER TABLE public.coding_submissions ADD COLUMN IF NOT EXISTS stdout text DEFAULT '';
ALTER TABLE public.coding_submissions ADD COLUMN IF NOT EXISTS stderr text DEFAULT '';
ALTER TABLE public.coding_submissions ADD COLUMN IF NOT EXISTS compile_output text DEFAULT '';
