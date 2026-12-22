"use client";

import * as React from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import type { Login } from "@/lib/planos/banco";

let cliente: Promise<SupabaseClient> | null = null;
export function auth(login: Login): Promise<SupabaseClient> {
  cliente ??= import("@supabase/supabase-js").then((m) => m.createClient(login.url, login.chave));
  return cliente;
}

/** undefined = ainda verificando; null = não entrou. */
export function useSessao(login: Login | null) {
  const [sessao, setSessao] = React.useState<Session | null | undefined>(login ? undefined : null);
  const [recuperando, setRecuperando] = React.useState(false);
  React.useEffect(() => {
    if (!login) return;
    let parar = () => {};
    let ativo = true;
    auth(login).then((c) => {
      if (!ativo) return;
      const { data } = c.auth.onAuthStateChange((evento, s) => {
        if (evento === "PASSWORD_RECOVERY") setRecuperando(true);
        setSessao(s);
      });
      parar = () => data.subscription.unsubscribe();
    });
    return () => {
      ativo = false;
      parar();
    };
  }, [login]);
  return { sessao, recuperando, terminarRecuperacao: () => setRecuperando(false) };
}
