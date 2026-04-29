import { useEffect, useRef, useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { Camera, MapPin, Loader2, CheckCircle2, X } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const descSchema = z.string().trim().min(8, "Add a bit more detail (min 8 chars)").max(1000);

export default function Report() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationName, setLocationName] = useState<string>("");
  const [loadingLoc, setLoadingLoc] = useState(false);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => { if (user) detectLocation(); }, [user]);

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;

  function detectLocation() {
    if (!navigator.geolocation) { toast.error("Geolocation not supported"); return; }
    setLoadingLoc(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setCoords({ lat: latitude, lng: longitude });
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            { headers: { "Accept-Language": "en" } }
          );
          const j = await r.json();
          const name = j.display_name?.split(",").slice(0, 3).join(",") ?? "";
          setLocationName(name);
        } catch { /* ignore */ }
        setLoadingLoc(false);
      },
      () => { toast.error("Could not get location. Please allow access."); setLoadingLoc(false); }
    );
  }

  function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) { toast.error("Image must be under 10MB"); return; }
    setImageFile(f);
    setImagePreview(URL.createObjectURL(f));
  }

  async function findAreaId(lat: number, lng: number, locText: string): Promise<string | null> {
    // Best-effort: match the user's profile area, otherwise null
    const { data: profile } = await supabase.from("profiles").select("area_id").eq("id", user!.id).maybeSingle();
    return profile?.area_id ?? null;
  }

  async function submit() {
    try { descSchema.parse(description); } catch (err: any) { toast.error(err.errors?.[0]?.message); return; }
    if (!imageFile) { toast.error("Please add a photo"); return; }
    setSubmitting(true);
    try {
      // upload image
      const path = `${user!.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${imageFile.name.split(".").pop()}`;
      const { error: upErr } = await supabase.storage.from("complaint-photos").upload(path, imageFile, { upsert: false });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("complaint-photos").getPublicUrl(path);

      const area_id = coords ? await findAreaId(coords.lat, coords.lng, locationName) : null;

      const { error: insErr } = await supabase.from("complaints").insert({
        user_id: user!.id,
        area_id,
        image_url: pub.publicUrl,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        location_name: locationName || null,
        description: description.trim(),
      });
      if (insErr) throw insErr;

      setSuccess(true);
      setTimeout(() => navigate("/complaints"), 1400);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to submit");
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center px-6 text-center">
        <div className="flex h-20 w-20 animate-scale-in items-center justify-center rounded-full bg-success/15">
          <CheckCircle2 className="h-10 w-10 text-success" strokeWidth={2.5} />
        </div>
        <h2 className="mt-5 text-2xl font-bold">Submitted!</h2>
        <p className="mt-2 text-sm text-muted-foreground">Your complaint has been recorded. We'll keep you updated.</p>
      </div>
    );
  }

  return (
    <div className="px-5 pb-8 pt-4">
      <h1 className="text-2xl font-bold tracking-tight">Report a complaint</h1>
      <p className="mt-1 text-sm text-muted-foreground">A photo, a location, and a few words. That's all it takes.</p>

      <div className="mt-6 space-y-5">
        {/* Image */}
        <div>
          <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Photo</label>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={pickImage} className="hidden" />
          {!imagePreview ? (
            <button
              onClick={() => fileRef.current?.click()}
              className="mt-2 flex h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-secondary/40 transition-smooth hover:border-primary hover:bg-primary-soft"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
                <Camera className="h-6 w-6 text-primary" />
              </div>
              <p className="text-sm font-medium">Take photo or choose from gallery</p>
              <p className="text-xs text-muted-foreground">Max 10MB</p>
            </button>
          ) : (
            <div className="relative mt-2 overflow-hidden rounded-2xl">
              <img src={imagePreview} alt="Preview" className="h-56 w-full object-cover" />
              <button
                onClick={() => { setImagePreview(null); setImageFile(null); if (fileRef.current) fileRef.current.value = ""; }}
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-background/95 shadow-card"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Location */}
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              {loadingLoc ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <MapPin className="h-5 w-5 text-primary" />}
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold">Location</p>
              {coords ? (
                <>
                  <p className="text-xs text-muted-foreground">{locationName || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}</p>
                  <button onClick={detectLocation} className="mt-1 text-xs font-medium text-primary">Refresh</button>
                </>
              ) : (
                <button onClick={detectLocation} className="text-xs font-medium text-primary">Detect my location</button>
              )}
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Describe the issue</label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Garbage piled near the bus stop for 3 days..."
            rows={4}
            maxLength={1000}
            className="mt-2 resize-none"
          />
          <p className="mt-1 text-right text-[10px] text-muted-foreground">{description.length}/1000</p>
        </div>

        <Button onClick={submit} disabled={submitting} size="lg" className="w-full">
          {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting…</> : "Submit complaint"}
        </Button>
      </div>
    </div>
  );
}
