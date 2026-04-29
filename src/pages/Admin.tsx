import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { ArrowLeft, Users, AlertTriangle, FileText, Bell, BarChart3, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { ComplaintCard } from "@/components/ComplaintCard";
import { cn, statusLabel, fmtTime, weekdayName } from "@/lib/utils";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, PieChart, Pie, Cell, Legend,
} from "recharts";

export default function Admin() {
  const { isAdmin, isSuperAdmin, loading } = useAuth();
  const [stats, setStats] = useState({ total: 0, pending: 0, in_progress: 0, resolved: 0, missed: 0, alerts: 0 });
  const [complaints, setComplaints] = useState<any[]>([]);
  const [missed, setMissed] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [byArea, setByArea] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => { if (isAdmin) load(); }, [isAdmin]);

  async function load() {
    setLoadingData(true);
    const [{ data: cs }, { data: ms }, { data: al }] = await Promise.all([
      supabase.from("complaints").select("*, areas(name, cities(name))").order("created_at", { ascending: false }).limit(100),
      supabase.from("missed_pickups").select("*, areas(name, cities(name))").order("created_at", { ascending: false }).limit(50),
      supabase.from("admin_alerts").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    const arr = (cs ?? []) as any[];
    setComplaints(arr);
    setMissed((ms ?? []) as any);
    setAlerts((al ?? []) as any);
    const counts = { total: arr.length, pending: 0, in_progress: 0, resolved: 0, missed: (ms ?? []).length, alerts: (al ?? []).filter((a: any) => !a.acknowledged).length };
    arr.forEach((c) => (counts as any)[c.status]++);
    setStats(counts);

    // by-area aggregation
    const map = new Map<string, number>();
    arr.forEach((c) => { const k = c.areas?.name ?? "Unknown"; map.set(k, (map.get(k) ?? 0) + 1); });
    setByArea(Array.from(map.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8));
    setLoadingData(false);
  }

  if (loading) return null;
  if (!isAdmin) return <Navigate to="/" replace />;

  async function ack(id: string) {
    await supabase.from("admin_alerts").update({ acknowledged: true }).eq("id", id);
    setAlerts((a) => a.map((x) => x.id === id ? { ...x, acknowledged: true } : x));
  }

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <h1 className="text-base font-semibold">Admin dashboard</h1>
            </div>
          </div>
          {isSuperAdmin && (
            <Button asChild size="sm" variant="outline">
              <Link to="/admin/users"><Users className="mr-1.5 h-4 w-4" /> Manage admins</Link>
            </Button>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-5 px-5 py-5">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Total" value={stats.total} icon={<FileText className="h-4 w-4" />} />
          <Kpi label="Pending" value={stats.pending} icon={<Bell className="h-4 w-4" />} accent="warning" />
          <Kpi label="In progress" value={stats.in_progress} icon={<BarChart3 className="h-4 w-4" />} accent="primary" />
          <Kpi label="Resolved" value={stats.resolved} icon={<ShieldCheck className="h-4 w-4" />} accent="success" />
        </div>

        <Tabs defaultValue="complaints">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="complaints">Complaints</TabsTrigger>
            <TabsTrigger value="missed">Missed <span className="ml-1 text-[10px]">({stats.missed})</span></TabsTrigger>
            <TabsTrigger value="alerts">Alerts <span className="ml-1 text-[10px]">({stats.alerts})</span></TabsTrigger>
            <TabsTrigger value="schedules">Schedules</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="complaints" className="mt-4 space-y-3">
            {loadingData && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
            {complaints.map((c) => <ComplaintCard key={c.id} complaint={c} />)}
          </TabsContent>

          <TabsContent value="missed" className="mt-4 space-y-3">
            {missed.length === 0 && <Empty>No missed pickups reported.</Empty>}
            {missed.map((m) => (
              <div key={m.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-warning" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{m.location}</p>
                    {m.comment && <p className="mt-0.5 text-xs text-muted-foreground">{m.comment}</p>}
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {m.areas?.name ?? "—"} · {formatDistanceToNow(new Date(m.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                {m.image_url && <img src={m.image_url} alt="" className="mt-3 h-40 w-full rounded-xl object-cover" />}
              </div>
            ))}
          </TabsContent>

          <TabsContent value="alerts" className="mt-4 space-y-3">
            {alerts.length === 0 && <Empty>No alerts. Quiet day!</Empty>}
            {alerts.map((a) => (
              <div key={a.id} className={cn("rounded-2xl border bg-card p-4", a.acknowledged ? "border-border opacity-60" : "border-warning/50")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                        a.severity === "critical" && "bg-destructive text-destructive-foreground",
                        a.severity === "high" && "bg-warning/20 text-warning-foreground",
                        a.severity === "medium" && "bg-primary-soft text-primary",
                        a.severity === "low" && "bg-secondary text-secondary-foreground",
                      )}>{a.severity}</span>
                      <span className="text-[10px] text-muted-foreground">{formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold">{a.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{a.summary}</p>
                  </div>
                  {!a.acknowledged && <Button size="sm" variant="outline" onClick={() => ack(a.id)}>Ack</Button>}
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="schedules" className="mt-4">
            <SchedulesEditor />
          </TabsContent>

          <TabsContent value="analytics" className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">Complaints by status</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={[{ name: "Pending", value: stats.pending }, { name: "In progress", value: stats.in_progress }, { name: "Resolved", value: stats.resolved }]} dataKey="value" outerRadius={70} label>
                      <Cell fill="hsl(var(--warning))" />
                      <Cell fill="hsl(var(--primary))" />
                      <Cell fill="hsl(var(--success))" />
                    </Pie>
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">Top areas by complaint count</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byArea}>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="value" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function Kpi({ label, value, icon, accent }: { label: string; value: number; icon: React.ReactNode; accent?: "warning" | "primary" | "success" }) {
  const tint = accent === "warning" ? "bg-warning/15 text-warning-foreground" : accent === "primary" ? "bg-primary-soft text-primary" : accent === "success" ? "bg-success/15 text-success" : "bg-secondary text-foreground";
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className={cn("inline-flex h-8 w-8 items-center justify-center rounded-lg", tint)}>{icon}</div>
      <p className="mt-2 text-2xl font-bold">{value}</p>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
function Empty({ children }: any) { return <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">{children}</div>; }

function SchedulesEditor() {
  const [cities, setCities] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [city, setCity] = useState(""); const [area, setArea] = useState("");
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { supabase.from("cities").select("*").order("name").then(({ data }) => setCities(data ?? [])); }, []);
  useEffect(() => { if (city) supabase.from("areas").select("*").eq("city_id", city).order("name").then(({ data }) => setAreas(data ?? [])); else setAreas([]); }, [city]);
  useEffect(() => { if (area) supabase.from("pickup_schedules").select("*").eq("area_id", area).order("weekday").then(({ data }) => setList(data ?? [])); else setList([]); }, [area]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <select value={city} onChange={(e) => { setCity(e.target.value); setArea(""); }} className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
          <option value="">Choose city</option>
          {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={area} onChange={(e) => setArea(e.target.value)} disabled={!city} className="rounded-xl border border-border bg-background px-3 py-2 text-sm disabled:opacity-50">
          <option value="">Choose area</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      {list.map((s) => (
        <div key={s.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
          <span className="rounded-lg bg-primary-soft px-2 py-1 text-xs font-semibold text-primary">{weekdayName(s.weekday)}</span>
          <span className="text-sm">{fmtTime(s.start_time)} – {fmtTime(s.end_time)}</span>
          <span className="ml-auto text-xs text-muted-foreground">{s.waste_type}</span>
        </div>
      ))}
      {area && list.length === 0 && <Empty>No schedule entries for this area.</Empty>}
    </div>
  );
}
