// Edge Function: lista os utilizadores (id + email) para o painel do admin.
// Publicar com: supabase functions deploy admin-list-users --no-verify-jwt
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

    const admin = createClient(url, serviceRole, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data } = await admin.auth.admin.listUsers();

    return json({
      users: (data?.users ?? []).map((u) => ({ id: u.id, email: u.email ?? null })),
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Erro interno." }, 500);
  }
});
