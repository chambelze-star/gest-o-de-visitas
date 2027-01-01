// Edge Function: convida um utilizador por email (apenas administrador).
// Limitada a 3 utilizadores ativos; usa a service_role APENAS no servidor.
// Publicar com: supabase functions deploy admin-invite --no-verify-jwt
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
    } = await userClient.auth.getUser();
    if (!user) return json({ error: "Não autenticado." }, 401);

    const { data: profile } = await userClient
      .from("profiles")
      .select("role, is_active")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profile?.role !== "admin" || !profile?.is_active) {
      return json({ error: "Sem permissões de administrador." }, 403);
    }

    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    if (!email) return json({ error: "Email inválido." }, 400);

    const admin = createClient(url, serviceRole, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { count } = await admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true);
    if ((count ?? 0) >= 3) {
      return json({ error: "Limite máximo de 3 utilizadores atingido." }, 400);
    }

    const { error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: Deno.env.get("SITE_URL") ?? undefined,
    });
    if (error) return json({ error: error.message }, 400);

    return json({ ok: true });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Erro interno." }, 500);
  }
});
