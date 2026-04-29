import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ComplaintCard } from "@/components/ComplaintCard";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type { ComplaintRow } from "@/lib/types";

export default function Complaints() {
  const [items, setItems] = useState<ComplaintRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string>("all");
  const [sort, setSort] = useState<string>("newest");

  useEffect(() => {
    setLoading(true);
    let q = supabase.from("complaints").select("*, areas(name, cities(name))");
    if (status !== "all") q = q.eq("status", status as any);
    q = q.order("created_at", { ascending: sort === "oldest" }).limit(50);
    q.then(({ data }) => { setItems((data ?? []) as any); setLoading(false); });
  }, [status, sort]);

  return (
    <div className="px-5 pb-8 pt-4">
      <h1 className="text-2xl font-bold tracking-tight">All complaints</h1>
      <p className="mt-1 text-sm text-muted-foreground">Browse what's being reported across Hassan district.</p>

      <div className="mt-4 flex gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 flex-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In progress</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-9 w-32"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="oldest">Oldest</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 space-y-3">
        {loading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        {!loading && items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            No complaints match these filters.
          </div>
        )}
        {items.map((c) => <ComplaintCard key={c.id} complaint={c} />)}
      </div>
    </div>
  );
}
