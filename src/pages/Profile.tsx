import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { LogOut, Shield, Bell, Mail, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth, signOut } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function Profile() {
  const { user, loading, isAdmin, isSuperAdmin } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [areaName, setAreaName] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [myComplaints, setMyComplaints] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("*, areas(name, cities(name))").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        setProfile(data);
        const a: any = data?.areas;
        if (a) setAreaName(`${a.name}, ${a.cities?.name}`);
      });
    supabase.from("complaints").select("id", { count: "exact", head: true }).eq("user_id", user.id)
      .then(({ count }) => setMyComplaints(count ?? 0));
  }, [user]);

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;

  async function save() {
    if (!profile) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({
      full_name: profile.full_name,
      phone: profile.phone,
      notify_email: profile.notify_email,
      notify_inapp: profile.notify_inapp,
    }).eq("id", user!.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Profile saved");
  }

  if (!profile) return <div className="px-5 pt-4 space-y-3"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-40 rounded-2xl" /></div>;

  const initials = (profile.full_name || user.email || "U").split(" ").map((s: string) => s[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="px-5 pb-8 pt-4">
      <div className="flex items-center gap-4">
        <Avatar className="h-16 w-16">
          <AvatarImage src={profile.avatar_url ?? ""} />
          <AvatarFallback className="bg-primary text-primary-foreground text-lg">{initials}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <p className="text-lg font-semibold">{profile.full_name || "Unnamed"}</p>
          <p className="text-xs text-muted-foreground">{user.email}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {isSuperAdmin && <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-accent-foreground">Super Admin</span>}
            {isAdmin && !isSuperAdmin && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">Admin</span>}
            {!isAdmin && <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-secondary-foreground">Citizen</span>}
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-border bg-card p-4">
        <Stat label="Complaints" value={myComplaints} />
        <Stat label="Area" value={areaName ? "Set" : "—"} />
        <Stat label="Email alerts" value={profile.notify_email ? "On" : "Off"} />
      </div>

      <div className="mt-5 space-y-4">
        <Section title="Personal">
          <div>
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">Full name</Label>
            <Input value={profile.full_name ?? ""} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} />
          </div>
          <div>
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">Phone</Label>
            <Input value={profile.phone ?? ""} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="+91 …" />
          </div>
          <Link to="/schedule" className="flex items-center gap-2 rounded-xl border border-border bg-background p-3 text-sm">
            <MapPin className="h-4 w-4 text-primary" />
            <span className="flex-1 truncate">{areaName || "Set your area"}</span>
            <span className="text-xs text-primary">Change</span>
          </Link>
        </Section>

        <Section title="Notifications">
          <Toggle icon={<Bell className="h-4 w-4" />} label="In-app notifications" checked={profile.notify_inapp}
            onChange={(v) => setProfile({ ...profile, notify_inapp: v })} />
          <Toggle icon={<Mail className="h-4 w-4" />} label="Email reminders" checked={profile.notify_email}
            onChange={(v) => setProfile({ ...profile, notify_email: v })} />
        </Section>

        <Button onClick={save} disabled={saving} className="w-full" size="lg">
          {saving ? "Saving…" : "Save changes"}
        </Button>

        {isAdmin && (
          <Link to="/admin" className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
            <Shield className="h-5 w-5 text-primary" />
            <span className="flex-1 text-sm font-semibold">Admin dashboard</span>
            <span className="text-xs text-muted-foreground">→</span>
          </Link>
        )}

        <Button variant="outline" onClick={signOut} className="w-full gap-2">
          <LogOut className="h-4 w-4" /> Sign out
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="text-center">
      <p className="text-lg font-bold">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  );
}
function Toggle({ icon, label, checked, onChange }: { icon: React.ReactNode; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary">{icon}</div>
      <span className="flex-1 text-sm">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
