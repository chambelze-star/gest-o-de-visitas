// Edge Function: envia por email, para o endereço da PRÓPRIA conta autenticada,
// o ficheiro Excel (.xlsx) gerado no cliente com os registos da grelha.
//
// Segurança:
//  - O destinatário nunca vem do corpo do pedido: é sempre `user.email` do JWT.
//  - Só utilizadores com perfil ativo podem enviar.
//  - Valida nome do ficheiro, tamanho e assinatura ZIP/.xlsx em base64.
//  - Limite simples de 1 envio por minuto por utilizador (por instância).
//  - Não registra emails nem conteúdo nos logs.
//
// Publicar com:
//   supabase functions deploy send-visits-email --remote=<ref> --use-api --no-verify-jwt --yes
//
// Secrets (Edge Functions → Secrets):
//   EMAIL_FROM       remetente verificado no fornecedor (ex.: o seu email)
//   EMAIL_FROM_NAME  (opcional) nome apresentado do remetente
//   BREVO_API_KEY    chave da API transacional da Brevo (plano gratuito)  OU
//   RESEND_API_KEY   chave da API da Resend (requer domínio verificado)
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

const MAX_BASE64_CHARS = 7_000_000; // ~5 MB de ficheiro
const FILENAME_RE = /^visitas-\d{4}-\d{2}-\d{2}\.xlsx$/;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const COOLDOWN_MS = 60_000;

// Limite simples por utilizador (em memória, por instância da função).
const lastSent = new Map<string, number>();

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function providerError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.message === "string" && data.message.trim()) return data.message.trim();
  } catch {
    /* corpo não JSON */
  }
  return "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;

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
      .select("is_active")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!profile?.is_active) return json({ error: "Conta sem acesso ativo." }, 403);

    const to = (user.email ?? "").trim();
    if (!to) return json({ error: "A conta não tem um email associado." }, 400);

    let body: { filename?: unknown; contentBase64?: unknown; count?: unknown };
    try {
      body = await req.json();
    } catch {
      return json({ error: "Pedido inválido." }, 400);
    }

    const filename = typeof body?.filename === "string" ? body.filename : "";
    const contentBase64 = typeof body?.contentBase64 === "string" ? body.contentBase64 : "";
    const count =
      typeof body?.count === "number" && Number.isFinite(body.count)
        ? Math.max(0, Math.trunc(body.count))
        : 0;

    if (!FILENAME_RE.test(filename)) return json({ error: "Nome de ficheiro inválido." }, 400);
    if (
      !contentBase64 ||
      contentBase64.length > MAX_BASE64_CHARS ||
      contentBase64.length % 4 !== 0 ||
      !BASE64_RE.test(contentBase64)
    ) {
      return json({ error: "Ficheiro inválido ou demasiado grande." }, 400);
    }
    // Assinatura ZIP ("PK\x03\x04") em base64 começa por "UEsDB".
    if (!contentBase64.startsWith("UEsDB")) {
      return json({ error: "O ficheiro não é um .xlsx válido." }, 400);
    }

    const now = Date.now();
    if (now - (lastSent.get(user.id) ?? 0) < COOLDOWN_MS) {
      return json({ error: "Aguarde um minuto antes de enviar novamente." }, 429);
    }
    lastSent.set(user.id, now);

    const from = (Deno.env.get("EMAIL_FROM") ?? "").trim();
    const fromName = (Deno.env.get("EMAIL_FROM_NAME") ?? "").trim() || "Gestão de Visitas";
    const brevoKey = (Deno.env.get("BREVO_API_KEY") ?? "").trim();
    const resendKey = (Deno.env.get("RESEND_API_KEY") ?? "").trim();

    if (!from || (!brevoKey && !resendKey)) {
      lastSent.delete(user.id);
      return json(
        {
          error:
            "O envio de email ainda não está configurado (defina EMAIL_FROM e BREVO_API_KEY ou RESEND_API_KEY nos secrets das Edge Functions).",
        },
        503,
      );
    }

    const subject = `Visitas a clientes — exportação Excel (${filename})`;
    const countLabel = count === 1 ? "1 registo" : `${count} registos`;
    const text = [
      "Segue em anexo o ficheiro Excel exportado da aplicação de Gestão de Visitas.",
      "",
      `Ficheiro: ${filename}`,
      `Registos: ${countLabel}`,
      "",
      "AVISO: o ficheiro contém dados em texto simples. Guarde-o em local seguro e elimine-o quando já não precisar.",
    ].join("\n");
    const html =
      "<p>Segue em anexo o ficheiro Excel exportado da aplicação de Gestão de Visitas.</p>" +
      `<p><strong>Ficheiro:</strong> ${escapeHtml(filename)}<br/><strong>Registos:</strong> ${escapeHtml(countLabel)}</p>` +
      "<p><strong>AVISO:</strong> o ficheiro contém dados em texto simples. Guarde-o em local seguro e elimine-o quando já não precisar.</p>";

    if (brevoKey) {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: { email: from, name: fromName },
          to: [{ email: to }],
          subject,
          textContent: text,
          htmlContent: html,
          attachment: [{ content: contentBase64, name: filename }],
        }),
      });
      if (!res.ok) {
        lastSent.delete(user.id);
        const detail = await providerError(res);
        return json({ error: `O serviço de email recusou o envio${detail ? `: ${detail}` : "."}` }, 502);
      }
    } else {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${fromName} <${from}>`,
          to: [to],
          subject,
          text,
          html,
          attachments: [{ filename, content: contentBase64 }],
        }),
      });
      if (!res.ok) {
        lastSent.delete(user.id);
        const detail = await providerError(res);
        return json({ error: `O serviço de email recusou o envio${detail ? `: ${detail}` : "."}` }, 502);
      }
    }

    return json({ ok: true, to });
  } catch {
    return json({ error: "Erro interno ao enviar o email." }, 500);
  }
});
