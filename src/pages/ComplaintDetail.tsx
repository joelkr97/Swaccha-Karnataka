import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, MapPin, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, statusLabel } from "@/lib/utils";
import { toast } from "sonner";
import type { ComplaintRow } from "@/lib/types";

interface HistoryRow {
  id: string;
  from_status: string | null;
  to_status: string;
  created_at: string;
  note: string | null;
}

const statusStyle: Record<string, string> = {
  pending: "bg-warning/15 text-warning-foreground border-warning/30",
  in_progress: "bg-primary-soft text-primary border-primary/30",
  resolved: "bg-success/15 text-success border-success/30",
};

export default function ComplaintDetail() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const [c, setC] = useState<ComplaintRow | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => { load(); }, [id]);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("complaints")
      .select("*, areas(name, cities(name))")
      .eq("id", id!)
      .maybeSingle();
    setC(data as any);
    const { data: h } = await supabase
      .from("complaint_status_history")
      .select("*")
      .eq("complaint_id", id!)
      .order("created_at", { ascending: true });
    setHistory((h ?? []) as any);
    setLoading(false);
  }

  async function update(status: "pending" | "in_progress" | "resolved") {
    setUpdating(true);
    const { error } = await supabase.from("complaints").update({ status }).eq("id", id!);
    setUpdating(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Status updated");
    load();
  }

  if (loading) return <div className="px-5 pt-4 space-y-3"><Skeleton className="h-56 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /></div>;
  if (!c) return <div className="p-10 text-center text-sm text-muted-foreground">Complaint not found.</div>;

  const place = c.areas ? `${c.areas.name}${c.areas.cities ? ", " + c.areas.cities.name : ""}` : c.location_name ?? "Unknown";

  return (
    <div className="pb-8">
      <div className="px-5 pt-3">
        <Link to="/complaints" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" /> Back</Link>
      </div>

      {c.image_url && (
        <div className="mt-3 overflow-hidden">
          <img src={c.image_url} alt="Complaint" className="h-72 w-full object-cover" />
        </div>
      )}

      <div className="px-5 pt-5">
        <div className="flex items-center justify-between">
          <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs font-medium", statusStyle[c.status])}>
            {statusLabel(c.status)}
          </span>
          <span className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
        </div>

        <p className="mt-4 text-base leading-relaxed">{c.description}</p>

        <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4" /> {place}
        </div>

        {isAdmin && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Admin actions</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant={c.status === "pending" ? "default" : "outline"} onClick={() => update("pending")} disabled={updating}>Pending</Button>
              <Button size="sm" variant={c.status === "in_progress" ? "default" : "outline"} onClick={() => update("in_progress")} disabled={updating}>In Progress</Button>
              <Button size="sm" variant={c.status === "resolved" ? "default" : "outline"} onClick={() => update("resolved")} disabled={updating}>Resolved</Button>
              {updating && <Loader2 className="ml-auto h-4 w-4 animate-spin text-muted-foreground" />}
            </div>
          </div>
        )}

        {/* Timeline */}
        <div className="mt-6">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Status timeline</p>
          <div className="mt-3 space-y-3">
            {history.map((h) => (
              <div key={h.id} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft">
                  {h.to_status === "resolved" ? <CheckCircle2 className="h-4 w-4 text-success" /> : <Clock className="h-4 w-4 text-primary" />}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{statusLabel(h.to_status)}</p>
                  <p className="text-xs text-muted-foreground">{format(new Date(h.created_at), "PPp")}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
