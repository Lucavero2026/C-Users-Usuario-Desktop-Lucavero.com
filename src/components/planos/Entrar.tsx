"use client";

import * as React from "react";
import { Button, Field, Input } from "@/components/ui";
import type { Login } from "@/lib/planos/banco";
import { auth } from "./sessao";

type Modo = "entrar" | "criar" | "esqueci" | "nova";

const TEXTOS: Record<Modo, { titulo: string; botao: string }> = {
  entrar: { titulo: "Entrar", botao: "Entrar" },
  criar: { titulo: "Criar conta", botao: "Criar conta grátis" },
  esqueci: { titulo: "Recuperar senha", botao: "Enviar link por e-mail" },
  nova: { titulo: "Nova senha", botao: "Salvar nova senha" },
};

function traduzir(m: string): string {
  if (/invalid login/i.test(m)) return "E-mail ou senha não conferem.";
  if (/already registered/i.test(m)) return "Este e-mail já tem conta. Use Entrar.";
  if (/not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/password/i.test(m)) return "Escolha uma senha com pelo menos 8 caracteres.";
  if (/rate|seconds/i.test(m)) return "Muitas tentativas. Aguarde um minuto.";
  return "Não deu certo agora. Tente de novo em instantes.";
}

export function Entrar({ login, inicial = "entrar", aoSalvarSenha }: { login: Login; inicial?: Modo; aoSalvarSenha?: () => void }) {
  const [modo, setModo] = React.useState<Modo>(inicial);
  const [email, setEmail] = React.useState("");
  const [senha, setSenha] = React.useState("");
  const [ocupado, setOcupado] = React.useState(false);
  const [erro, setErro] = React.useState("");
  const [aviso, setAviso] = React.useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setAviso("");
    setOcupado(true);
    try {
      const c = await auth(login);
      const volta = `${location.origin}/conta`;
      if (modo === "criar") {
        const { data, error } = await c.auth.signUp({ email, password: senha, options: { emailRedirectTo: volta } });
        if (error) throw error;
        if (!data.session) setAviso("Conta criada. Abra o link que enviamos para o seu e-mail e depois entre aqui.");
      } else if (modo === "esqueci") {
        const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: volta });
        if (error) throw error;
        setAviso("Se este e-mail tiver conta, o link chega em alguns minutos.");
      } else if (modo === "nova") {
        const { error } = await c.auth.updateUser({ password: senha });
        if (error) throw error;
        aoSalvarSenha?.();
      } else {
        const { error } = await c.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      }
    } catch (x) {
      setErro(traduzir(x instanceof Error ? x.message : ""));
    } finally {
      setOcupado(false);
    }
  }

  const ir = (m: Modo, texto: string) => (
    <button type="button" className="focus-ring rounded font-semibold text-brand underline underline-offset-4" onClick={() => { setModo(m); setErro(""); setAviso(""); }}>
      {texto}
    </button>
  );

  return (
    <form onSubmit={enviar} className="card mx-auto max-w-md space-y-4 p-6">
      <h2 className="text-xl font-bold">{TEXTOS[modo].titulo}</h2>
      {modo !== "nova" && (
        <Field label="E-mail">
          <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      )}
      {modo !== "esqueci" && (
        <Field label="Senha" hint={modo === "entrar" ? undefined : "Pelo menos 8 caracteres."}>
          <Input
            type="password" required minLength={modo === "entrar" ? undefined : 8}
            autoComplete={modo === "entrar" ? "current-password" : "new-password"}
            value={senha} onChange={(e) => setSenha(e.target.value)}
          />
        </Field>
      )}
      {modo === "criar" && (
        <p className="text-sm text-muted">
          Ao criar a conta, você aceita os <a className="underline" href="/termos" target="_blank">Termos de Uso</a> e a{" "}
          <a className="underline" href="/privacidade" target="_blank">Política de Privacidade</a>.
        </p>
      )}
      {erro && <p role="alert" className="text-sm font-medium text-rose-700 dark:text-rose-300">{erro}</p>}
      {aviso && <p role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-300">{aviso}</p>}
      <Button type="submit" disabled={ocupado} className="w-full">{TEXTOS[modo].botao}</Button>
      {modo !== "nova" && (
        <div className="flex flex-wrap justify-between gap-3 text-sm">
          {modo === "entrar" ? ir("criar", "Criar conta grátis") : ir("entrar", "Já tenho conta")}
          {modo === "entrar" && ir("esqueci", "Esqueci a senha")}
        </div>
      )}
    </form>
  );
}
