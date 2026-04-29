import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM = `You are the Swachh Karnataka assistant — a friendly civic-support agent for the Hassan district waste-management app.

You help citizens:
- understand how to report garbage complaints (photo + GPS + description on /report)
- check their pickup schedule (on /schedule, after they choose their area)
- report missed pickups (/missed-pickup)
- look up the status of their own complaints

You ALSO recognize serious or urgent issues — e.g. hazardous waste, biomedical waste, repeated missed pickups, overflowing community bins, anything affecting public health — and call the \`escalate_to_admin\` tool to alert administrators.

Be concise, warm, and use simple language. Use Markdown formatting (lists, bold) for clarity. If a user asks about something unrelated to civic waste, politely redirect.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { messages } = await req.json();

    // Pre-fetch user context
    const { data: profile } = await admin
      .from("profiles")
      .select("full_name, area_id, areas(name, cities(name))")
      .eq("id", user.id)
      .maybeSingle();
    const { data: complaints } = await admin
      .from("complaints").select("id, description, status, created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(5);
    let scheduleText = "User has not set their area yet.";
    const areaInfo: any = profile?.areas;
    if (profile?.area_id) {
      const { data: scheds } = await admin
        .from("pickup_schedules").select("weekday, start_time, end_time")
        .eq("area_id", profile.area_id).order("weekday");
      const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
      scheduleText = `Area: ${areaInfo?.name}, ${areaInfo?.cities?.name}.\nPickup days: ${
        (scheds ?? []).map((s) => `${days[s.weekday]} ${s.start_time.slice(0,5)}–${s.end_time.slice(0,5)}`).join("; ") || "none configured"
      }`;
    }
    const complaintsText = (complaints ?? []).length === 0
      ? "User has no past complaints."
      : "Recent complaints:\n" + complaints!.map((c) => `- [${c.status}] ${c.description.slice(0, 80)} (${new Date(c.created_at).toLocaleDateString()})`).join("\n");

    const contextMsg = {
      role: "system",
      content: `User context:\nName: ${profile?.full_name ?? "—"}\n${scheduleText}\n${complaintsText}`,
    };

    const tools = [{
      type: "function",
      function: {
        name: "escalate_to_admin",
        description: "Use when a user reports a serious civic issue: hazardous/biomedical waste, public-health risk, repeated missed pickups, or anything urgent. Creates an alert visible to admins and super admin.",
        parameters: {
          type: "object",
          properties: {
            severity: { type: "string", enum: ["low","medium","high","critical"] },
            title: { type: "string", description: "Short headline (≤80 chars)" },
            summary: { type: "string", description: "1–3 sentence summary of the issue" },
          },
          required: ["severity", "title", "summary"],
        },
      },
    }];

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "system", content: SYSTEM }, contextMsg, ...messages],
        tools,
        stream: false,
      }),
    });

    if (aiResp.status === 429) return new Response(JSON.stringify({ error: "Too many requests, please try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (aiResp.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits in Settings." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (!aiResp.ok) {
      const t = await aiResp.text();
      console.error("AI error", aiResp.status, t);
      return new Response(JSON.stringify({ error: "AI service error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await aiResp.json();
    const choice = data.choices?.[0];
    let reply: string = choice?.message?.content ?? "";
    let escalated = false;

    const toolCalls = choice?.message?.tool_calls ?? [];
    for (const tc of toolCalls) {
      if (tc.function?.name === "escalate_to_admin") {
        try {
          const args = JSON.parse(tc.function.arguments || "{}");
          await admin.from("admin_alerts").insert({
            source: "chatbot",
            severity: args.severity || "medium",
            title: String(args.title).slice(0, 80),
            summary: String(args.summary).slice(0, 1000),
            related_table: "chat_conversations",
          });
          // also notify all admins / super_admins
          const { data: roles } = await admin.from("user_roles").select("user_id").in("role", ["admin","super_admin"]);
          if (roles?.length) {
            await admin.from("notifications").insert(roles.map((r) => ({
              user_id: r.user_id, type: "admin_alert",
              title: `New alert: ${args.title}`.slice(0, 100),
              body: args.summary, link: "/admin",
            })));
          }
          escalated = true;
        } catch (e) { console.error("escalate failed", e); }
      }
    }
    if (escalated && !reply) reply = "I've flagged this to the admin team — they'll look into it shortly.";
    if (escalated) reply += "\n\n_✅ This issue has been escalated to administrators._";

    return new Response(JSON.stringify({ reply, escalated }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("chat error", e);
    return new Response(JSON.stringify({ error: e.message ?? "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
