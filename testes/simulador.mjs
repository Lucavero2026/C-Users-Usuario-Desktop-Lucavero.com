// Imita Supabase, Asaas e a IA para testar os planos sem dinheiro nem dados reais.
// O banco é um Postgres de verdade (PGlite) rodando supabase/planos-manual.sql.
import http from "node:http";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

export const TOKEN = "token-de-teste-com-mais-de-32-caracteres";
export async function simular(porta, site) {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key, email text unique, senha text);
    create table public.profiles (id uuid primary key references auth.users(id) on delete cascade); -- Redadito, no mesmo banco
    grant usage on schema public to anon, authenticated, service_role;`);
  const sql = readFileSync(new URL("../supabase/planos-manual.sql", import.meta.url), "utf8");
  await db.exec(sql);
  await db.exec(sql); // precisa aguentar rodar duas vezes

  const asaas = { clientes: {}, assinaturas: {}, pagamentos: {}, falhar: null, estornos: [] };
  let n = 0;
  let ia = "ok";
  const novoPagamento = (d) => {
    const id = `pay_${++n}`;
    return (asaas.pagamentos[id] = { id, status: "PENDING", billingType: "UNDEFINED", invoiceUrl: `http://localhost:${porta}/fatura/${id}`, ...d });
  };
  const jwt = (id) => ["e30", Buffer.from(JSON.stringify({ sub: id, exp: 4e9 })).toString("base64url"), "x"].join(".");
  const sessao = (u) => ({
    access_token: jwt(u.id), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r",
    user: { id: u.id, email: u.email, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
  });
  const avisar = (evento, p) =>
    fetch(`${site}/api/asaas/webhook`, {
      method: "POST", headers: { "content-type": "application/json", "asaas-access-token": TOKEN },
      body: JSON.stringify({ id: `evt_${++n}`, event: evento, payment: p }),
    }).then(async (r) => ({ status: r.status, ...(await r.json()) }));

  const sim = {
    db, asaas, avisar,
    ia: (m) => (ia = m),
    pagar: async (id, tipo = "PIX") => {
      Object.assign(asaas.pagamentos[id], { status: "RECEIVED", billingType: tipo });
      return avisar("PAYMENT_RECEIVED", asaas.pagamentos[id]);
    },
    renovar: (assinatura, vencimento) => {
      const s = asaas.assinaturas[assinatura];
      return novoPagamento({ value: s.value, dueDate: vencimento, subscription: s.id, customer: s.customer }).id;
    },
  };

  const servidor = http.createServer(async (req, res) => {
    let corpo = "";
    for await (const c of req) corpo += c;
    const b = corpo && corpo[0] === "{" ? JSON.parse(corpo) : {};
    const url = new URL(req.url, "http://x");
    const p = url.pathname;
    const ok = (d, s = 200) => {
      res.writeHead(s, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" });
      res.end(d === undefined ? "" : JSON.stringify(d));
    };
    try {
      if (req.method === "OPTIONS") return ok({});
      if (p.startsWith("/fatura/")) {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        return res.end(`<h1>Fatura simulada</h1><p id="valor">${asaas.pagamentos[p.slice(8)]?.value}</p>`);
      }
      // --- Supabase
      const quem = () => {
        try { return JSON.parse(Buffer.from((req.headers.authorization || "").split(".")[1], "base64url")).sub; } catch { return null; }
      };
      if (p === "/auth/v1/signup") {
        const u = { id: randomUUID(), email: b.email };
        try { await db.query("insert into auth.users values ($1,$2,$3)", [u.id, b.email, b.password]); }
        catch { return ok({ msg: "User already registered", code: 422 }, 422); }
        return ok(sessao(u));
      }
      if (p === "/auth/v1/token") {
        const { rows } = await db.query("select * from auth.users where email=$1 and senha=$2", [b.email, b.password]);
        return rows[0] ? ok(sessao(rows[0])) : ok({ msg: "Invalid login credentials" }, 400);
      }
      if (p === "/auth/v1/logout") return ok(undefined, 204);
      if (p === "/auth/v1/user") {
        const { rows } = await db.query("select * from auth.users where id::text=$1", [quem()]);
        return rows[0] ? ok(sessao(rows[0]).user) : ok({ msg: "invalid" }, 401);
      }
      if (p.startsWith("/auth/v1/admin/users/")) {
        await db.query("delete from auth.users where id=$1", [p.split("/").pop()]);
        return ok({});
      }
      if (p.startsWith("/rest/v1/rpc/")) {
        const nomes = Object.keys(b);
        const valores = nomes.map((k) => (b[k] !== null && typeof b[k] === "object" ? JSON.stringify(b[k]) : b[k] === null ? null : String(b[k])));
        const f = p.split("/").pop();
        const { rows: tipos } = await db.query("select unnest(proargnames) n, format_type(unnest(proargtypes::oid[]),null) t from pg_proc where proname=$1", [f]);
        const args = nomes.map((k, i) => `${k} => $${i + 1}::text::${tipos.find((t) => t.n === k).t}`).join(",");
        const r = await db.transaction(async (tx) => {
          await tx.exec("set local role service_role");
          return tx.query(`select to_jsonb(${f}(${args})) as r`.replace(/to_jsonb\((manual_(?:salvar|devolver|concluir|criar_cobranca|apagar_cobranca|apagar)\(.*\))\)/, "$1"), valores);
        });
        return ok(r.rows[0].r === "" ? null : r.rows[0].r);
      }
      // --- IA
      if (p.startsWith("/v1/messages")) {
        if (ia === "erro") return ok({ type: "error", error: { type: "invalid_request_error", message: "simulado" } }, 400);
        const passos = ia === "vazio" ? [] : [{ titulo: "Lave", descricao: "Lave bem.", tempo: 1, atencao: "" }];
        const manual = { titulo: "Teste", objetivo: "x", materiais: [], cuidados: [], passos, conferencia: [], duvidas: [] };
        return ok({ id: "m", type: "message", role: "assistant", model: "simulado", stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(manual) }], usage: { input_tokens: 1, output_tokens: 1 } });
      }
      // --- Asaas
      if (p.startsWith("/asaas")) {
        const [, , tipo, id, acao] = p.split("/");
        const chave = `${req.method} ${tipo}`;
        if (asaas.falhar === chave) return ok({ errors: [{ description: "falha simulada" }] }, 500);
        if (chave === "POST customers") { const c = { id: `cus_${++n}`, ...b }; asaas.clientes[c.id] = c; return ok(c); }
        if (chave === "POST subscriptions") {
          const s = { id: `sub_${++n}`, ...b }; asaas.assinaturas[s.id] = s;
          novoPagamento({ value: b.value, dueDate: b.nextDueDate, subscription: s.id, customer: b.customer });
          return ok(s);
        }
        if (chave === "PUT subscriptions") {
          const s = asaas.assinaturas[id]; if (!s) return ok({}, 404);
          s.value = b.value;
          if (b.updatePendingPayments) for (const x of Object.values(asaas.pagamentos)) if (x.subscription === id && x.status === "PENDING") x.value = b.value;
          return ok(s);
        }
        if (chave === "DELETE subscriptions") {
          if (!asaas.assinaturas[id]) return ok({}, 404);
          delete asaas.assinaturas[id];
          for (const x of Object.values(asaas.pagamentos)) if (x.subscription === id && ["PENDING", "OVERDUE"].includes(x.status)) delete asaas.pagamentos[x.id];
          return ok({ deleted: true });
        }
        if (chave === "GET payments" && !id) return ok({ data: Object.values(asaas.pagamentos).filter((x) => x.subscription === url.searchParams.get("subscription")) });
        const x = asaas.pagamentos[id];
        if (chave === "POST payments" && acao === "refund") {
          if (x.billingType === "BOLETO") return ok({ errors: [{ description: "boleto" }] }, 400);
          x.status = "REFUNDED"; asaas.estornos.push(id); return ok(x);
        }
        if (chave === "POST payments") return ok(novoPagamento(b));
        if (!x) return ok({}, 404);
        if (chave === "DELETE payments") { delete asaas.pagamentos[id]; return ok({}); }
        return ok(x);
      }
      ok({ erro: "rota " + p }, 404);
    } catch (e) {
      ok({ message: String(e.message || e) }, 500);
    }
  });
  await new Promise((r) => servidor.listen(porta, r));
  sim.fechar = () => servidor.close();
  return sim;
}
