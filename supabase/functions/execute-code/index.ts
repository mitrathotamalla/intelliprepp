import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const judgeUrl = Deno.env.get("JUDGE0_URL");
    if (!judgeUrl) {
      return new Response(
        JSON.stringify({ error: "JUDGE0_URL not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { source_code, language_id, stdin } = await req.json();

    // Submit to Judge0
    const submitRes = await fetch(`${judgeUrl}/submissions?base64_encoded=false&wait=true&fields=*`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source_code,
        language_id,
        stdin: stdin || "",
      }),
    });

    if (!submitRes.ok) {
      const errText = await submitRes.text();
      return new Response(
        JSON.stringify({ error: `Judge0 error: ${submitRes.status}`, details: errText }),
        { status: submitRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await submitRes.json();

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
