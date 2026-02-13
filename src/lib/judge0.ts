// Judge0 direct client — calls Judge0 API directly from frontend
// Falls back to Supabase Edge Function if direct call fails (e.g. in cloud preview)

import { supabase } from "@/integrations/supabase/client";

const JUDGE0_URL = "http://localhost:2358";

export const LANGUAGE_MAP: Record<string, { id: number; label: string }> = {
  python: { id: 71, label: "Python 3" },
  javascript: { id: 63, label: "JavaScript" },
  java: { id: 62, label: "Java" },
  cpp: { id: 54, label: "C++ (GCC)" },
  c: { id: 50, label: "C (GCC)" },
};

interface Judge0Result {
  stdout: string;
  stderr: string;
  compile_output: string;
  status: { id: number; description: string };
  time: string;
  memory: number;
}

async function submitDirect(
  source_code: string,
  language_id: number,
  stdin: string
): Promise<Judge0Result> {
  const res = await fetch(
    `${JUDGE0_URL}/submissions?base64_encoded=false&wait=true&fields=*`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source_code, language_id, stdin: stdin || "" }),
    }
  );
  if (!res.ok) throw new Error(`Judge0 error: ${res.status}`);
  return res.json();
}

async function submitViaEdge(
  source_code: string,
  language_id: number,
  stdin: string
): Promise<Judge0Result> {
  const { data, error } = await supabase.functions.invoke("execute-code", {
    body: { source_code, language_id, stdin },
  });
  if (error) throw error;
  return data;
}

export async function executeCode(
  source_code: string,
  language_id: number,
  stdin: string = ""
): Promise<Judge0Result> {
  try {
    // Try direct Judge0 first (works when running locally)
    return await submitDirect(source_code, language_id, stdin);
  } catch {
    // Fallback to edge function (works in cloud/deployed)
    return await submitViaEdge(source_code, language_id, stdin);
  }
}
