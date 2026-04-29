import { useEffect, useRef, useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { Camera, AlertTriangle, X, Loader2, CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const locSchema = z.string().trim().min(3, "Where did the pickup miss?").max(200);

export default function MissedPickup() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [location, setLocation] = useState("");
  const [comment, setComment] = useState("");
  const [areaId, setAreaId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (user) {
      supabase.from("profiles").select("area_id").eq("id", user.id).maybeSingle()
        .then(({ data }) => setAreaId(data?.area_id ?? null));
    }
  }, [user]);

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;

  function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 10 * 1024 * 1024) { toast.error("Image must be under 10MB"); return; }
    setFile(f); setPreview(URL.createObjectURL(f));
  }

  async function submit() {
    try { locSchema.parse(location); } catch (err: any) { toast.error(err.errors?.[0]?.message); return; }
    setSubmitting(true);
    try {
      let image_url: string | null = null;
      if (file) {
        const path = `${user!.id}/${Date.now()}.${file.name.split(".").pop()}`;
        const { error: upErr } = await supabase.storage.from("missed-pickup-photos").upload(path, file);
        if (upErr) throw upErr;
        image_url = supabase.storage.from("missed-pickup-photos").getPublicUrl(path).data.publicUrl;
      }
      const { error } = await supabase.from("missed_pickups").insert({
        user_id: user!.id,
        area_id: areaId,
        location: location.trim(),
        image_url,
        comment: comment.trim() || null,
      });
      if (error) throw error;
      setSuccess(true);
      setTimeout(() => navigate("/"), 1400);
    } catch (e: any) { toast.error(e.message); setSubmitting(false); }
  }

  if (success) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center px-6 text-center">
        <div className="flex h-20 w-20 animate-scale-in items-center justify-center rounded-full bg-success/15">
          <CheckCircle2 className="h-10 w-10 text-success" strokeWidth={2.5} />
        </div>
        <h2 className="mt-5 text-2xl font-bold">Reported!</h2>
        <p className="mt-2 text-sm text-muted-foreground">Admins have been notified about the missed pickup.</p>
      </div>
    );
  }

  return (
    <div className="px-5 pb-8 pt-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warning/15">
          <AlertTriangle className="h-6 w-6 text-warning" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Missed pickup</h1>
          <p className="text-xs text-muted-foreground">Let us know if collection was missed.</p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">House / location</Label>
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Door #45, M.G. Road, near temple" maxLength={200} />
        </div>
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Comment (optional)</Label>
          <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} placeholder="Any extra details…" />
        </div>
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Photo (optional)</Label>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={pickImage} className="hidden" />
          {!preview ? (
            <button onClick={() => fileRef.current?.click()} className="mt-2 flex h-32 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-secondary/40 hover:border-primary">
              <Camera className="h-5 w-5 text-primary" /> <span className="text-sm">Add a photo</span>
            </button>
          ) : (
            <div className="relative mt-2 overflow-hidden rounded-2xl">
              <img src={preview} alt="" className="h-44 w-full object-cover" />
              <button onClick={() => { setFile(null); setPreview(null); }} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-background/95 shadow-card"><X className="h-4 w-4" /></button>
            </div>
          )}
        </div>

        <Button onClick={submit} disabled={submitting} size="lg" className="w-full">
          {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Reporting…</> : "Report missed pickup"}
        </Button>
      </div>
    </div>
  );
}
