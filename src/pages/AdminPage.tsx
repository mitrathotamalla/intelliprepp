import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Users, BookOpen, Code2, Plus, Trash2, Shield, BarChart3, Search, Edit } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLocation, useNavigate } from "react-router-dom";

// Derive tab from pathname
function getTabFromPath(pathname: string): string {
  if (pathname.startsWith("/admin/content")) return "content";
  if (pathname.startsWith("/admin/reports")) return "reports";
  return "users"; // default for /admin and /admin/users
}

const AdminPage = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = getTabFromPath(location.pathname);

  const [users, setUsers] = useState<any[]>([]);
  const [tests, setTests] = useState<any[]>([]);
  const [problems, setProblems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState("");

  // Report data
  const [reportData, setReportData] = useState({
    totalSubmissions: 0,
    totalAttempts: 0,
    avgTestScore: 0,
    topSolvers: [] as any[],
  });

  // Test form state
  const [testDialogOpen, setTestDialogOpen] = useState(false);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [testForm, setTestForm] = useState({
    title: "",
    description: "",
    type: "aptitude" as string,
    difficulty: "easy" as string,
    time_limit: 30,
    questions: "[]",
  });

  // Problem form state
  const [problemDialogOpen, setProblemDialogOpen] = useState(false);
  const [editingProblemId, setEditingProblemId] = useState<string | null>(null);
  const [problemForm, setProblemForm] = useState({
    title: "",
    description: "",
    difficulty: "easy" as string,
    topic: "",
    company_tags: "[]",
    solution: "{}",
    test_cases: "[]",
    starter_code: "{}",
  });

  const fetchData = async () => {
    setLoading(true);
    const [usersRes, testsRes, problemsRes, subsRes, attemptsRes] = await Promise.all([
      supabase.from("profiles").select("*, user_roles(role)"),
      supabase.from("tests").select("*").order("created_at", { ascending: false }),
      supabase.from("coding_problems").select("*").order("created_at", { ascending: false }),
      supabase.from("coding_submissions").select("user_id, status, score"),
      supabase.from("test_attempts").select("user_id, score, completed_at"),
    ]);

    setUsers((usersRes.data as any[]) || []);
    setTests((testsRes.data as any[]) || []);
    setProblems((problemsRes.data as any[]) || []);

    // Reports
    const subs = subsRes.data || [];
    const atts = (attemptsRes.data || []).filter((a: any) => a.completed_at);
    const avgScore = atts.length > 0
      ? Math.round(atts.reduce((acc: number, a: any) => acc + (a.score || 0), 0) / atts.length)
      : 0;

    // Top solvers
    const solverMap = new Map<string, number>();
    subs.filter((s: any) => s.status === "accepted").forEach((s: any) => {
      solverMap.set(s.user_id, (solverMap.get(s.user_id) || 0) + 1);
    });
    const topSolvers = Array.from(solverMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([uid, count]) => {
        const prof = (usersRes.data || []).find((u: any) => u.user_id === uid);
        return { name: prof?.name || "Unknown", count };
      });

    setReportData({
      totalSubmissions: subs.length,
      totalAttempts: atts.length,
      avgTestScore: avgScore,
      topSolvers,
    });

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleTabChange = (tab: string) => {
    if (tab === "users") navigate("/admin/users");
    else if (tab === "content") navigate("/admin/content");
    else if (tab === "reports") navigate("/admin/reports");
  };

  const handleCreateTest = async () => {
    let parsedQuestions;
    try {
      parsedQuestions = JSON.parse(testForm.questions);
    } catch {
      toast({ title: "Invalid JSON", description: "Questions must be valid JSON", variant: "destructive" });
      return;
    }

    if (editingTestId) {
      const { error } = await supabase.from("tests").update({
        title: testForm.title,
        description: testForm.description,
        type: testForm.type,
        difficulty: testForm.difficulty,
        time_limit: testForm.time_limit,
        questions: parsedQuestions,
      } as any).eq("id", editingTestId);

      if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
      else toast({ title: "Test updated" });
    } else {
      const { error } = await supabase.from("tests").insert({
        title: testForm.title,
        description: testForm.description,
        type: testForm.type,
        difficulty: testForm.difficulty,
        time_limit: testForm.time_limit,
        questions: parsedQuestions,
        created_by: user?.id,
      } as any);

      if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
      else toast({ title: "Test created" });
    }

    setTestDialogOpen(false);
    setEditingTestId(null);
    setTestForm({ title: "", description: "", type: "aptitude", difficulty: "easy", time_limit: 30, questions: "[]" });
    fetchData();
  };

  const handleEditTest = (test: any) => {
    setEditingTestId(test.id);
    setTestForm({
      title: test.title,
      description: test.description || "",
      type: test.type,
      difficulty: test.difficulty,
      time_limit: test.time_limit,
      questions: JSON.stringify(test.questions, null, 2),
    });
    setTestDialogOpen(true);
  };

  const handleCreateProblem = async () => {
    let parsedTags, parsedSolution, parsedTestCases, parsedStarterCode;
    try {
      parsedTags = JSON.parse(problemForm.company_tags);
      parsedSolution = JSON.parse(problemForm.solution);
      parsedTestCases = JSON.parse(problemForm.test_cases);
      parsedStarterCode = JSON.parse(problemForm.starter_code);
    } catch {
      toast({ title: "Invalid JSON", description: "All JSON fields must be valid", variant: "destructive" });
      return;
    }

    const payload = {
      title: problemForm.title,
      description: problemForm.description,
      difficulty: problemForm.difficulty,
      topic: problemForm.topic,
      company_tags: parsedTags,
      solution: parsedSolution,
      test_cases: parsedTestCases,
      starter_code: parsedStarterCode,
      created_by: user?.id,
    } as any;

    if (editingProblemId) {
      delete payload.created_by;
      const { error } = await supabase.from("coding_problems").update(payload).eq("id", editingProblemId);
      if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
      else toast({ title: "Problem updated" });
    } else {
      const { error } = await supabase.from("coding_problems").insert(payload);
      if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
      else toast({ title: "Problem created" });
    }

    setProblemDialogOpen(false);
    setEditingProblemId(null);
    setProblemForm({ title: "", description: "", difficulty: "easy", topic: "", company_tags: "[]", solution: "{}", test_cases: "[]", starter_code: "{}" });
    fetchData();
  };

  const handleEditProblem = (p: any) => {
    setEditingProblemId(p.id);
    setProblemForm({
      title: p.title,
      description: p.description || "",
      difficulty: p.difficulty,
      topic: p.topic || "",
      company_tags: JSON.stringify(p.company_tags || [], null, 2),
      solution: JSON.stringify(p.solution || {}, null, 2),
      test_cases: JSON.stringify(p.test_cases || [], null, 2),
      starter_code: JSON.stringify(p.starter_code || {}, null, 2),
    });
    setProblemDialogOpen(true);
  };

  const handleDeleteTest = async (id: string) => {
    const { error } = await supabase.from("tests").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else fetchData();
  };

  const handleDeleteProblem = async (id: string) => {
    const { error } = await supabase.from("coding_problems").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else fetchData();
  };

  const handleToggleRole = async (userId: string, currentRole: string) => {
    const newRole = currentRole === "admin" ? "student" : "admin";
    const { error } = await supabase
      .from("user_roles")
      .update({ role: newRole } as any)
      .eq("user_id", userId);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: `Role updated to ${newRole}` });
      fetchData();
    }
  };

  const filteredUsers = users.filter((u: any) =>
    (u.name || "").toLowerCase().includes(userSearch.toLowerCase()) ||
    (u.email || "").toLowerCase().includes(userSearch.toLowerCase())
  );

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="text-muted-foreground">Manage users, content, and view reports</p>
        </motion.div>

        {/* Summary */}
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            { icon: Users, label: "Total Users", value: users.length, gradient: "gradient-primary" },
            { icon: BookOpen, label: "Total Tests", value: tests.length, gradient: "gradient-accent" },
            { icon: Code2, label: "Total Problems", value: problems.length, gradient: "gradient-amber" },
            { icon: BarChart3, label: "Avg Test Score", value: `${reportData.avgTestScore}%`, gradient: "gradient-primary" },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.gradient}`}>
                <stat.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <div className="text-2xl font-bold text-foreground">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="content">Content</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          {/* USERS TAB */}
          <TabsContent value="users" className="mt-4 space-y-4">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search users..." className="pl-10" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} />
            </div>
            <div className="rounded-2xl border border-border bg-card">
              <div className="hidden border-b border-border px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground md:grid md:grid-cols-12 md:gap-4">
                <div className="col-span-3">Name</div>
                <div className="col-span-3">Email</div>
                <div className="col-span-2">Department</div>
                <div className="col-span-2">Role</div>
                <div className="col-span-2">Actions</div>
              </div>
              {filteredUsers.map((u: any) => {
                const userRole = u.user_roles?.[0]?.role || "student";
                return (
                  <div key={u.id} className="border-b border-border px-6 py-4 last:border-0 md:grid md:grid-cols-12 md:items-center md:gap-4">
                    <div className="col-span-3 text-sm font-medium text-foreground">{u.name || "—"}</div>
                    <div className="col-span-3 text-sm text-muted-foreground">{u.email}</div>
                    <div className="col-span-2 text-sm text-muted-foreground">{u.department || "—"}</div>
                    <div className="col-span-2">
                      <Badge variant={userRole === "admin" ? "default" : "secondary"}>
                        {userRole}
                      </Badge>
                    </div>
                    <div className="col-span-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleRole(u.user_id, userRole)}
                        className="gap-1"
                      >
                        <Shield className="h-3 w-3" />
                        {userRole === "admin" ? "Demote" : "Promote"}
                      </Button>
                    </div>
                  </div>
                );
              })}
              {filteredUsers.length === 0 && (
                <div className="px-6 py-8 text-center text-muted-foreground">No users found</div>
              )}
            </div>
          </TabsContent>

          {/* CONTENT TAB */}
          <TabsContent value="content" className="mt-4 space-y-6">
            {/* Tests Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-foreground">Tests</h3>
                <Dialog open={testDialogOpen} onOpenChange={(open) => { setTestDialogOpen(open); if (!open) setEditingTestId(null); }}>
                  <DialogTrigger asChild>
                    <Button className="gradient-primary border-0 text-primary-foreground gap-2">
                      <Plus className="h-4 w-4" /> Create Test
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>{editingTestId ? "Edit Test" : "Create New Test"}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>Title</Label>
                        <Input value={testForm.title} onChange={(e) => setTestForm({ ...testForm, title: e.target.value })} />
                      </div>
                      <div>
                        <Label>Description</Label>
                        <Textarea value={testForm.description} onChange={(e) => setTestForm({ ...testForm, description: e.target.value })} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>Type</Label>
                          <Select value={testForm.type} onValueChange={(v) => setTestForm({ ...testForm, type: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="aptitude">Aptitude</SelectItem>
                              <SelectItem value="technical">Technical</SelectItem>
                              <SelectItem value="verbal">Verbal</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label>Difficulty</Label>
                          <Select value={testForm.difficulty} onValueChange={(v) => setTestForm({ ...testForm, difficulty: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="easy">Easy</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="hard">Hard</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div>
                        <Label>Time Limit (minutes)</Label>
                        <Input type="number" value={testForm.time_limit} onChange={(e) => setTestForm({ ...testForm, time_limit: parseInt(e.target.value) || 30 })} />
                      </div>
                      <div>
                        <Label>Questions (JSON)</Label>
                        <Textarea
                          rows={6}
                          value={testForm.questions}
                          onChange={(e) => setTestForm({ ...testForm, questions: e.target.value })}
                          placeholder='[{"question": "What is 2+2?", "options": ["3","4","5","6"], "answer": 1}]'
                          className="font-mono text-xs"
                        />
                      </div>
                      <Button onClick={handleCreateTest} className="w-full gradient-primary border-0 text-primary-foreground">
                        {editingTestId ? "Update Test" : "Create Test"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <div className="rounded-2xl border border-border bg-card">
                {tests.map((test: any) => (
                  <div key={test.id} className="flex items-center justify-between border-b border-border px-6 py-4 last:border-0">
                    <div>
                      <div className="text-sm font-medium text-foreground">{test.title}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary">{test.type}</Badge>
                        <Badge variant="outline">{test.difficulty}</Badge>
                        <span className="text-xs text-muted-foreground">{test.time_limit} min • {Array.isArray(test.questions) ? test.questions.length : 0} Qs</span>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => handleEditTest(test)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDeleteTest(test.id)} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {tests.length === 0 && (
                  <div className="px-6 py-8 text-center text-muted-foreground">No tests created yet</div>
                )}
              </div>
            </div>

            {/* Problems Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-foreground">Coding Problems</h3>
                <Dialog open={problemDialogOpen} onOpenChange={(open) => { setProblemDialogOpen(open); if (!open) setEditingProblemId(null); }}>
                  <DialogTrigger asChild>
                    <Button className="gradient-primary border-0 text-primary-foreground gap-2">
                      <Plus className="h-4 w-4" /> Create Problem
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>{editingProblemId ? "Edit Problem" : "Create Coding Problem"}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>Title</Label>
                        <Input value={problemForm.title} onChange={(e) => setProblemForm({ ...problemForm, title: e.target.value })} />
                      </div>
                      <div>
                        <Label>Description</Label>
                        <Textarea rows={4} value={problemForm.description} onChange={(e) => setProblemForm({ ...problemForm, description: e.target.value })} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>Difficulty</Label>
                          <Select value={problemForm.difficulty} onValueChange={(v) => setProblemForm({ ...problemForm, difficulty: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="easy">Easy</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="hard">Hard</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label>Topic</Label>
                          <Input value={problemForm.topic} onChange={(e) => setProblemForm({ ...problemForm, topic: e.target.value })} />
                        </div>
                      </div>
                      <div>
                        <Label>Company Tags (JSON array)</Label>
                        <Input value={problemForm.company_tags} onChange={(e) => setProblemForm({ ...problemForm, company_tags: e.target.value })} placeholder='["Google", "Amazon"]' />
                      </div>
                      <div>
                        <Label>Test Cases (JSON)</Label>
                        <Textarea rows={3} value={problemForm.test_cases} onChange={(e) => setProblemForm({ ...problemForm, test_cases: e.target.value })} className="font-mono text-xs" />
                      </div>
                      <div>
                        <Label>Starter Code (JSON)</Label>
                        <Textarea rows={3} value={problemForm.starter_code} onChange={(e) => setProblemForm({ ...problemForm, starter_code: e.target.value })} className="font-mono text-xs" placeholder='{"python": "def solution():\n    pass"}' />
                      </div>
                      <Button onClick={handleCreateProblem} className="w-full gradient-primary border-0 text-primary-foreground">
                        {editingProblemId ? "Update Problem" : "Create Problem"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <div className="rounded-2xl border border-border bg-card">
                {problems.map((problem: any) => (
                  <div key={problem.id} className="flex items-center justify-between border-b border-border px-6 py-4 last:border-0">
                    <div>
                      <div className="text-sm font-medium text-foreground">{problem.title}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline">{problem.difficulty}</Badge>
                        <span className="text-xs text-muted-foreground">{problem.topic}</span>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => handleEditProblem(problem)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDeleteProblem(problem.id)} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {problems.length === 0 && (
                  <div className="px-6 py-8 text-center text-muted-foreground">No problems yet</div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* REPORTS TAB */}
          <TabsContent value="reports" className="mt-4 space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-border bg-card p-6">
                <div className="text-3xl font-bold text-foreground">{reportData.totalSubmissions}</div>
                <div className="text-sm text-muted-foreground">Total Code Submissions</div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6">
                <div className="text-3xl font-bold text-foreground">{reportData.totalAttempts}</div>
                <div className="text-sm text-muted-foreground">Completed Test Attempts</div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6">
                <div className="text-3xl font-bold text-foreground">{reportData.avgTestScore}%</div>
                <div className="text-sm text-muted-foreground">Average Test Score</div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6">
              <h3 className="text-lg font-semibold text-foreground mb-4">Top Problem Solvers</h3>
              {reportData.topSolvers.length > 0 ? (
                <div className="space-y-3">
                  {reportData.topSolvers.map((solver: any, i: number) => (
                    <div key={i} className="flex items-center justify-between rounded-xl bg-muted/50 p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full gradient-primary text-sm font-bold text-primary-foreground">
                          #{i + 1}
                        </span>
                        <span className="text-sm font-medium text-foreground">{solver.name}</span>
                      </div>
                      <span className="text-sm font-semibold text-foreground">{solver.count} problems</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No submissions yet.</p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default AdminPage;
