import { Link } from "react-router-dom";
import { MapPin, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn, statusLabel } from "@/lib/utils";
import type { ComplaintRow } from "@/lib/types";

const statusStyle: Record<string, string> = {
  pending: "bg-warning/15 text-warning-foreground border-warning/30",
  in_progress: "bg-primary-soft text-primary border-primary/30",
  resolved: "bg-success/15 text-success border-success/30",
};

export function ComplaintCard({ complaint }: { complaint: ComplaintRow }) {
  const place =
    complaint.areas?.name
      ? `${complaint.areas.name}${complaint.areas.cities?.name ? ", " + complaint.areas.cities.name : ""}`
      : complaint.location_name ?? "Location unknown";

  return (
    <Link
      to={`/complaints/${complaint.id}`}
      className="block animate-fade-in-up overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-smooth hover:shadow-elegant"
    >
      <div className="flex">
        {complaint.image_url && (
          <div className="relative h-28 w-28 shrink-0 overflow-hidden bg-muted">
            <img src={complaint.image_url} alt="Complaint" className="h-full w-full object-cover" loading="lazy" />
          </div>
        )}
        <div className="flex-1 p-3">
          <div className="flex items-start justify-between gap-2">
            <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium", statusStyle[complaint.status])}>
              {statusLabel(complaint.status)}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {formatDistanceToNow(new Date(complaint.created_at), { addSuffix: true })}
            </span>
          </div>
          <p className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug">{complaint.description}</p>
          <div className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{place}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
