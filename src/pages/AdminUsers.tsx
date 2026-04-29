import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { ArrowLeft, ShieldPlus, ShieldMinus, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function AdminUsers() {
  const { isSuperAdmin, loading } = useAuth();
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<Record<string, string[]>>({});

  useEffect(() => { if (isSuperAdmin) load(); }, [isSuperAdmin]);

  async function load() {
    const { data: profiles } = await supabase.from("profiles").select("id, full_name, email, avatar_url").order("created_at", { ascending: false }).limit(200);
    const { data: rs } = await supabase.from("user_roles").select("user_id, role");
    const map: Record<string, string[]> = {};
    (rs ?? []).forEach((r: any) => { (map[r.user_id] ||= []).push(r.role); });
    setUsers(profiles ?? []);
    setRoles(map);
  }

  async function toggleAdmin(uid: string, makeAdmin: boolean) {
    if (makeAdmin) {
      const { error } = await supabase.from("user_roles").insert({ user_id: uid, role: "admin" });
      if (error) return toast.error(error.message);
      toast.success("Promoted to admin");
    } else {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", uid).eq("role", "admin");
      if (error) return toast.error(error.message);
      toast.success("Admin role removed");
    }
    load();
  }

  if (loading) return null;
  if (!isSuperAdmin) return <Navigate to="/" replace />;

  const filtered = users.filter((u) => !search || (u.full_name ?? "").toLowerCase().includes(search.toLowerCase()) || (u.email ?? "").toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-5">
          <Link to="/admin" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
          <UserCog className="h-5 w-5 text-primary" />
          <h1 className="text-base font-semibold">Manage admins</h1>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-5 py-5 space-y-3">
        <Input placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {filtered.map((u) => {
          const r = roles[u.id] ?? [];
          const isSuper = r.includes("super_admin");
          const isAdm = r.includes("admin");
          return (
            <div key={u.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                {(u.full_name ?? u.email ?? "U").slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-semibold">{u.full_name ?? "Unnamed"}</p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                <div className="mt-0.5 flex gap-1">
                  {isSuper && <span className="rounded-full bg-accent/20 px-1.5 py-0.5 text-[10px] font-bold">Super</span>}
                  {isAdm && <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">Admin</span>}
                  {!isAdm && !isSuper && <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px]">Citizen</span>}
                </div>
              </div>
              {!isSuper && (
                isAdm
                  ? <Button size="sm" variant="outline" onClick={() => toggleAdmin(u.id, false)}><ShieldMinus className="mr-1 h-3.5 w-3.5" /> Remove</Button>
                  : <Button size="sm" onClick={() => toggleAdmin(u.id, true)}><ShieldPlus className="mr-1 h-3.5 w-3.5" /> Promote</Button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
