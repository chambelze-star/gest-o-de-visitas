// Edge Function: revoga o acesso de um utilizador (apenas administrador).
// Marca o perfil como inativo, remove as chaves partilhadas/públicas e termina
// as sessões. A rotação da chave de cifragem é feita no cliente do admin.
// Publicar com: supabase functions deploy admin-revoke --no-verify-jwt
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
    const userId = typeof body?.userId === "string" ? body.userId : "";
    if (!userId) return json({ error: "userId inválido." }, 400);
    if (userId === user.id) {
      return json({ error: "Não pode revogar a sua própria conta." }, 400);
    }

    const admin = createClient(url, serviceRole, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    await admin.from("profiles").update({ is_active: false }).eq("user_id", userId);
    await admin.from("key_shares").delete().eq("user_id", userId);
    await admin.from("public_keys").delete().eq("user_id", userId);

    // Termina as sessões ativas do utilizador.
    await admin.auth.admin.signOut(userId, "global");

    return json({ ok: true });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Erro interno." }, 500);
  }
});
