import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { executeCode, LANGUAGE_MAP } from "@/lib/judge0";
import { Play, CheckCircle2, Code2, Building2, XCircle, Clock, Cpu, AlertTriangle, Loader2 } from "lucide-react";

interface Problem {
  id: string;
  title: string;
  difficulty: string;
  topic: string;
  company_tags: string[];
  description: string;
  test_cases?: any[];
  solution?: any;
  starter_code?: Record<string, string>;
}

interface CodingProblemDetailProps {
  open: boolean;
  onClose: () => void;
  problem: Problem;
  userId: string;
  onSolved: () => void;
}

const CodingProblemDetail = ({ open, onClose, problem, userId, onSolved }: CodingProblemDetailProps) => {
  const { toast } = useToast();
  const [language, setLanguage] = useState("python");
  const starterCode = problem.starter_code && typeof problem.starter_code === "object"
    ? (problem.starter_code as Record<string, string>)
    : {};
  const [code, setCode] = useState(starterCode[language] || "");
  const [stdin, setStdin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    if (starterCode[lang] && !code.trim()) {
      setCode(starterCode[lang]);
    }
  };

  const handleSubmit = async () => {
    if (!code.trim()) {
      toast({ title: "Please write some code", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    setResult(null);

    try {
      const langInfo = LANGUAGE_MAP[language];
      const data = await executeCode(code, langInfo.id, stdin);

      const statusId = data?.status?.id;
      const isAccepted = statusId === 3;
      const isError = statusId >= 5;
      const statusDesc = data?.status?.description || "Unknown";

      const score = isAccepted ? 100 : isError ? 0 : 50;
      const status = isAccepted ? "accepted" : "attempted";

      setResult({
        status,
        statusDesc,
        statusId,
        score,
        stdout: data?.stdout || "",
        stderr: data?.stderr || "",
        compile_output: data?.compile_output || "",
        time: data?.time || "0",
        memory: data?.memory || 0,
      });

      // Save submission
      await supabase.from("coding_submissions").insert({
        user_id: userId,
        problem_id: problem.id,
        code,
        language,
        language_id: langInfo.id,
        status,
        score,
        stdout: data?.stdout || "",
        stderr: data?.stderr || "",
        compile_output: data?.compile_output || "",
        execution_time: parseFloat(data?.time || "0"),
        memory: data?.memory || 0,
      } as any);

      if (isAccepted) {
        toast({ title: "Code executed successfully! ✅", description: statusDesc });
        onSolved();
      } else if (isError) {
        toast({ title: "Execution Error", description: statusDesc, variant: "destructive" });
      } else {
        toast({ title: statusDesc, description: `Score: ${score}/100` });
      }
    } catch (err: any) {
      toast({ title: "Submission failed", description: err.message, variant: "destructive" });
      setResult({ status: "error", statusDesc: err.message, score: 0 });
    } finally {
      setSubmitting(false);
    }
  };

  const testCases = Array.isArray(problem.test_cases) ? problem.test_cases : [];

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto p-0 gap-0">
        <div className="grid lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Problem description */}
          <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                problem.difficulty === "easy" ? "bg-accent/10 text-accent"
                : problem.difficulty === "medium" ? "bg-amber/10 text-amber"
                : "bg-destructive/10 text-destructive"
              }`}>
                {problem.difficulty.charAt(0).toUpperCase() + problem.difficulty.slice(1)}
              </span>
              {problem.topic && <Badge variant="secondary">{problem.topic}</Badge>}
            </div>

            <h2 className="text-xl font-bold text-foreground">{problem.title}</h2>

            <div className="prose prose-sm text-muted-foreground whitespace-pre-wrap">
              {problem.description || "No description available."}
            </div>

            {problem.company_tags.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                {problem.company_tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                ))}
              </div>
            )}

            {testCases.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-foreground">Test Cases</h4>
                {testCases.map((tc: any, i: number) => (
                  <div key={i} className="rounded-lg bg-muted p-3 font-mono text-xs">
                    <div><span className="text-muted-foreground">Input: </span>{tc.input}</div>
                    <div><span className="text-muted-foreground">Output: </span>{tc.output}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Code editor */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Code2 className="h-4 w-4 text-primary" /> Solution
              </h3>
              <Select value={language} onValueChange={handleLanguageChange}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(LANGUAGE_MAP).map(([key, val]) => (
                    <SelectItem key={key} value={key}>{val.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Write your solution here..."
              className="min-h-[250px] font-mono text-sm bg-muted/50 resize-none"
              spellCheck={false}
            />

            {/* Custom Input */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Custom Input (stdin)</label>
              <Textarea
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                placeholder="Optional input..."
                className="min-h-[60px] font-mono text-xs bg-muted/50 resize-none"
                spellCheck={false}
              />
            </div>

            {/* Result */}
            {result && (
              <div className={`rounded-xl border p-4 space-y-2 ${
                result.statusId === 3 ? "bg-accent/5 border-accent/30"
                : result.statusId >= 5 ? "bg-destructive/5 border-destructive/30"
                : "bg-muted border-border"
              }`}>
                <div className="flex items-center gap-2">
                  {result.statusId === 3 ? (
                    <CheckCircle2 className="h-5 w-5 text-accent" />
                  ) : result.statusId >= 5 ? (
                    <XCircle className="h-5 w-5 text-destructive" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-amber" />
                  )}
                  <span className={`font-semibold text-sm ${
                    result.statusId === 3 ? "text-accent" : result.statusId >= 5 ? "text-destructive" : "text-amber"
                  }`}>
                    {result.statusDesc}
                  </span>
                  {result.time && (
                    <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" /> {result.time}s
                    </span>
                  )}
                  {result.memory > 0 && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Cpu className="h-3 w-3" /> {Math.round(result.memory)}KB
                    </span>
                  )}
                </div>

                {result.stdout && (
                  <div>
                    <div className="text-xs font-medium text-muted-foreground mb-1">Output:</div>
                    <pre className="rounded-lg bg-muted p-2 text-xs font-mono text-foreground whitespace-pre-wrap max-h-32 overflow-y-auto">
                      {result.stdout}
                    </pre>
                  </div>
                )}

                {result.stderr && (
                  <div>
                    <div className="text-xs font-medium text-destructive mb-1">Stderr:</div>
                    <pre className="rounded-lg bg-destructive/5 p-2 text-xs font-mono text-destructive whitespace-pre-wrap max-h-32 overflow-y-auto">
                      {result.stderr}
                    </pre>
                  </div>
                )}

                {result.compile_output && (
                  <div>
                    <div className="text-xs font-medium text-destructive mb-1">Compilation Error:</div>
                    <pre className="rounded-lg bg-destructive/5 p-2 text-xs font-mono text-destructive whitespace-pre-wrap max-h-32 overflow-y-auto">
                      {result.compile_output}
                    </pre>
                  </div>
                )}
              </div>
            )}

            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full gradient-primary border-0 text-primary-foreground gap-2"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {submitting ? "Executing..." : "Run & Submit"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CodingProblemDetail;
