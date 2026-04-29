import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Calendar, AlertTriangle, MessageCircle, ChevronRight, MapPin, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { ComplaintCard } from "@/components/ComplaintCard";
import type { ComplaintRow } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { weekdayName } from "@/lib/utils";

export default function Index() {
  const { user, isAdmin } = useAuth();
  const [recent, setRecent] = useState<ComplaintRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [todaySchedule, setTodaySchedule] = useState<{ start: string; end: string } | null>(null);
  const [areaName, setAreaName] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("complaints")
        .select("*, areas(name, cities(name))")
        .order("created_at", { ascending: false })
        .limit(6);
      setRecent((data ?? []) as any);
      setLoading(false);

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("area_id, areas(name, cities(name))")
          .eq("id", user.id)
          .maybeSingle();
        if (profile?.area_id) {
          const a: any = profile.areas;
          setAreaName(a ? `${a.name}, ${a.cities?.name}` : null);
          const today = new Date().getDay();
          const { data: sched } = await supabase
            .from("pickup_schedules")
            .select("start_time, end_time")
            .eq("area_id", profile.area_id)
            .eq("weekday", today)
            .maybeSingle();
          if (sched) setTodaySchedule({ start: sched.start_time, end: sched.end_time });
        }
      }
    })();
  }, [user]);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden gradient-hero px-5 pb-10 pt-8 text-primary-foreground">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -left-16 bottom-0 h-56 w-56 rounded-full bg-white/5 blur-3xl" />
        <div className="relative">
          <p className="text-xs font-medium uppercase tracking-wider opacity-80">Welcome</p>
          <h1 className="mt-1 text-2xl font-bold leading-tight">
            A cleaner Hassan,<br />one report at a time.
          </h1>

          {user && areaName && (
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs backdrop-blur">
              <MapPin className="h-3.5 w-3.5" /> {areaName}
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <Link to="/report" className="group flex items-center gap-3 rounded-2xl bg-white/95 p-3 text-foreground transition-smooth hover:scale-[1.02]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <Camera className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold">Report</p>
                <p className="text-[10px] text-muted-foreground">Photo + GPS</p>
              </div>
            </Link>
            <Link to="/missed-pickup" className="group flex items-center gap-3 rounded-2xl bg-white/95 p-3 text-foreground transition-smooth hover:scale-[1.02]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15">
                <AlertTriangle className="h-5 w-5 text-warning" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold">Missed</p>
                <p className="text-[10px] text-muted-foreground">Pickup report</p>
              </div>
            </Link>
            <Link to="/schedule" className="group flex items-center gap-3 rounded-2xl bg-white/95 p-3 text-foreground transition-smooth hover:scale-[1.02]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold">Schedule</p>
                <p className="text-[10px] text-muted-foreground">Your area</p>
              </div>
            </Link>
            <Link to="/chat" className="group flex items-center gap-3 rounded-2xl bg-white/95 p-3 text-foreground transition-smooth hover:scale-[1.02]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <MessageCircle className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold">Ask AI</p>
                <p className="text-[10px] text-muted-foreground">Get help</p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Today schedule */}
      {user && todaySchedule && (
        <section className="px-5 pt-5 animate-fade-in-up">
          <div className="rounded-2xl border border-primary/20 bg-primary-soft p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl gradient-primary shadow-glow">
                <Calendar className="h-5 w-5 text-primary-foreground" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-primary">Today's pickup</p>
                <p className="text-sm font-semibold">
                  {todaySchedule.start.slice(0, 5)} – {todaySchedule.end.slice(0, 5)}
                </p>
              </div>
              <Link to="/schedule" className="text-xs font-medium text-primary">
                View all <ChevronRight className="inline h-3 w-3" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {user && !areaName && (
        <section className="px-5 pt-5">
          <Link to="/profile" className="block rounded-2xl border border-dashed border-primary/30 bg-primary-soft/40 p-4 text-sm">
            <p className="font-semibold text-primary">Set your area</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tell us where you live to get pickup reminders.
            </p>
          </Link>
        </section>
      )}

      {/* Admin shortcut */}
      {isAdmin && (
        <section className="px-5 pt-5">
          <Link to="/admin" className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-card">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-foreground/5">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Admin dashboard</p>
                <p className="text-[11px] text-muted-foreground">Manage complaints & schedules</p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>
        </section>
      )}

      {/* Recent feed */}
      <section className="px-5 pb-6 pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent complaints</h2>
          <Link to="/complaints" className="text-xs font-medium text-primary">
            See all <ChevronRight className="inline h-3 w-3" />
          </Link>
        </div>
        <div className="space-y-3">
          {loading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
          {!loading && recent.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No complaints yet. Be the first to report.
            </div>
          )}
          {recent.map((c) => <ComplaintCard key={c.id} complaint={c} />)}
        </div>
      </section>

      {!user && (
        <section className="px-5 pb-8">
          <Button asChild className="w-full" size="lg">
            <Link to="/auth">Sign in to report</Link>
          </Button>
        </section>
      )}
    </div>
  );
}
