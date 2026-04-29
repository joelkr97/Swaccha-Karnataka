import { useEffect, useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { Calendar, MapPin, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { fmtTime, weekdayName } from "@/lib/utils";
import { toast } from "sonner";

interface CityRow { id: string; name: string; }
interface AreaRow { id: string; name: string; city_id: string; }
interface SchedRow { id: string; weekday: number; start_time: string; end_time: string; waste_type: string; }

export default function Schedule() {
  const { user, loading } = useAuth();
  const [cities, setCities] = useState<CityRow[]>([]);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [city, setCity] = useState<string>("");
  const [area, setArea] = useState<string>("");
  const [schedules, setSchedules] = useState<SchedRow[]>([]);
  const [savedAreaId, setSavedAreaId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("cities").select("*").order("name").then(({ data }) => setCities((data ?? []) as any));
    if (user) {
      supabase.from("profiles").select("area_id, areas(city_id)").eq("id", user.id).maybeSingle()
        .then(({ data }) => {
          if (data?.area_id) {
            setSavedAreaId(data.area_id);
            setArea(data.area_id);
            const cid = (data.areas as any)?.city_id;
            if (cid) setCity(cid);
          }
        });
    }
  }, [user]);

  useEffect(() => {
    if (!city) { setAreas([]); return; }
    supabase.from("areas").select("*").eq("city_id", city).order("name")
      .then(({ data }) => setAreas((data ?? []) as any));
  }, [city]);

  useEffect(() => {
    if (!area) { setSchedules([]); return; }
    supabase.from("pickup_schedules").select("*").eq("area_id", area).order("weekday")
      .then(({ data }) => setSchedules((data ?? []) as any));
  }, [area]);

  if (loading) return null;

  async function saveArea() {
    if (!user || !area) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ area_id: area }).eq("id", user.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    setSavedAreaId(area);
    toast.success("Area saved! You'll get reminders.");
  }

  const today = new Date().getDay();

  return (
    <div className="px-5 pb-8 pt-4">
      <h1 className="text-2xl font-bold tracking-tight">Pickup schedule</h1>
      <p className="mt-1 text-sm text-muted-foreground">Choose your area to see when garbage gets collected.</p>

      <div className="mt-5 grid gap-3">
        <Select value={city} onValueChange={(v) => { setCity(v); setArea(""); }}>
          <SelectTrigger><SelectValue placeholder="Choose city / town" /></SelectTrigger>
          <SelectContent>{cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={area} onValueChange={setArea} disabled={!city}>
          <SelectTrigger><SelectValue placeholder={city ? "Choose area / ward" : "Select a city first"} /></SelectTrigger>
          <SelectContent>{areas.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent>
        </Select>

        {user && area && area !== savedAreaId && (
          <Button onClick={saveArea} disabled={saving}>{saving ? "Saving…" : "Save as my area"}</Button>
        )}
        {user && area && area === savedAreaId && (
          <p className="flex items-center gap-1.5 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Saved as your area</p>
        )}
      </div>

      <div className="mt-6 space-y-2">
        {schedules.length === 0 && area && (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No schedule found for this area.
          </div>
        )}
        {schedules.map((s) => (
          <div key={s.id} className={`flex items-center gap-3 rounded-2xl border p-4 ${s.weekday === today ? "border-primary/30 bg-primary-soft" : "border-border bg-card"}`}>
            <div className={`flex h-12 w-12 flex-col items-center justify-center rounded-xl ${s.weekday === today ? "gradient-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>
              <span className="text-[10px] font-medium uppercase">{weekdayName(s.weekday)}</span>
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold">{weekdayName(s.weekday, true)}</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" /> {fmtTime(s.start_time)} – {fmtTime(s.end_time)}
              </p>
            </div>
            {s.weekday === today && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">Today</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
