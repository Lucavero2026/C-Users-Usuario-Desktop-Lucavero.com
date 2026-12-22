// node testes/tela.mjs <pasta com chapa.mp4>  — usa a IA de verdade (chaves do .env.local); pagamento simulado
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { simular, TOKEN } from "./simulador.mjs";
const dir = process.argv[2], SITE = "http://localhost:3102", SIM = "http://localhost:3190";
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const sim = await simular(3190, SITE);
const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3102"], { stdio: "ignore",
  env: { ...process.env, PLANOS_ATIVOS: "1", SUPABASE_URL: SIM, SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service", ASAAS_API_KEY: "teste", ASAAS_URL: `${SIM}/asaas`, ASAAS_WEBHOOK_TOKEN: TOKEN } });
const ch = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", "--remote-debugging-port=9391", `--user-data-dir=${path.join(dir, "perfil" + Date.now())}`, "--no-first-run", "about:blank"]);
const sair = (c) => { site.kill(); ch.kill(); sim.fechar(); process.exit(c); };
setTimeout(() => { console.log("tempo esgotado"); sair(1); }, 95000);
for (let i = 0; i < 60; i++) { if (await fetch(SITE + "/planos").then((r) => r.ok, () => 0)) break; await espera(300); }
let alvo; for (let i = 0; i < 40 && !alvo; i++) { alvo = await fetch("http://127.0.0.1:9391/json").then((r) => r.json()).then((l) => l.find((x) => x.type === "page"), () => 0); await espera(200); }
const ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let n = 0; const pend = {}; const erros = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d.result ?? d); if (d.method === "Runtime.exceptionThrown") erros.push(d.params.exceptionDetails.exception?.description?.slice(0, 200)); if (d.method === "Page.javascriptDialogOpening") { console.log("  pergunta:", d.params.message); c("Page.handleJavaScriptDialog", { accept: true }); } };
const c = (method, params = {}) => new Promise((r) => { pend[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => (await c("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.value;
const ate = async (e, s = 15) => { for (let i = 0; i < s * 5; i++) { if (await js(`!!(${e})`)) return; await espera(200); } console.log("NAO ACONTECEU:", e, "\n", await js("location.href+' '+document.querySelector('main')?.innerText.slice(0,900)")); await foto("erro"); sair(1); };
const tela = (w) => c("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 500 });
const foto = async (nome) => { const r = await c("Page.captureScreenshot", { captureBeyondViewport: true, clip: { x: 0, y: 0, width: await js("innerWidth"), height: Math.min(await js("document.querySelector('main').getBoundingClientRect().bottom+scrollY"), 3000), scale: 1 } }); fs.writeFileSync(path.join(dir, `p-${nome}.png`), Buffer.from(r.data, "base64")); };
const escrever = async (sel, v) => { await js(`document.querySelector(${JSON.stringify(sel)}).focus()`); await c("Input.insertText", { text: v }); };
const clicar = (t) => js(`(()=>{const b=[...document.querySelectorAll('main a,main button')].find(x=>x.innerText.trim().startsWith(${JSON.stringify(t)}));if(!b)return 'sem botao';b.click()})()`).then((r) => r && console.log("  ", t, r));
const tem = (t) => `document.querySelector('main').innerText.includes(${JSON.stringify(t)})`;
const passo = (t) => console.log("ok  ", t);
await c("Page.enable"); await c("Runtime.enable");
await tela(1280); await c("Page.navigate", { url: SITE + "/planos" }); await ate(tem("Assinar Essencial")); await js("localStorage.setItem('lv-cookies','1');document.querySelectorAll('[role=dialog]').forEach(x=>x.remove())"); await foto("planos");
await tela(375); await foto("planos-cel"); console.log("rolagem lateral no celular:", await js("document.documentElement.scrollWidth>innerWidth")); await tela(1280);
await clicar("Assinar Essencial"); await ate(tem("Criar conta grátis")); await espera(500);
await escrever("input[type=email]", "cliente@teste.local"); await escrever("input[type=password]", "senha-teste-1"); await clicar("Criar conta grátis");
await ate(tem("CPF ou CNPJ")); passo("conta criada e resumo da compra na tela"); await foto("resumo");
await escrever("input[autocomplete=name]", "Padaria Teste"); await escrever("input[maxlength='20']", "68.821.735/0002-09"); await js("document.querySelector('input[type=checkbox]').click()"); await clicar("Ir para o pagamento");
await ate("location.href.includes('/fatura/')"); passo("chegou na fatura de R$ " + (await js("document.querySelector('#valor').innerText")));
await sim.pagar((await js("location.href")).split("/").pop());
await c("Page.navigate", { url: SITE + "/conta" }); await ate(tem("Plano Essencial")); await ate(tem("10 de 10")); passo("plano liberado"); await foto("conta"); await tela(375); await foto("conta-cel"); console.log("rolagem lateral no celular:", await js("document.documentElement.scrollWidth>innerWidth")); await tela(1280);
await clicar("Criar um manual"); await ate("document.querySelector('input[type=file]:not([disabled])')"); await ate(tem("Criar o manual"));
const { root } = await c("DOM.getDocument"); const { nodeId } = await c("DOM.querySelector", { nodeId: root.nodeId, selector: "input[type=file]" });
await c("DOM.setFileInputFiles", { nodeId, files: [path.resolve(dir, "chapa.mp4")] }); await ate(tem("chapa.mp4")); await clicar("Criar o manual");
await ate("document.querySelector('.manual-folha')||document.querySelector('form [role=alert]')", 50);
console.log("   erro na tela:", await js("document.querySelector('form [role=alert]')?.innerText||'nenhum'"), "| passos:", await js("document.querySelectorAll('.manual-passos>li').length"), "| marca:", await js("!!document.querySelector('.manual-marca')")); passo("manual feito com IA de verdade");
await c("Page.navigate", { url: SITE + "/conta" }); await ate(tem("9 de 10")); passo("cota descontada");
await clicar("Aumentar"); await ate(tem("só a diferença")); await foto("aumentar"); await clicar("Voltar"); await ate(tem("Cancelar assinatura"));
await clicar("Cancelar assinatura"); await ate(tem("Assinatura cancelada")); passo("cancelado pela tela"); await foto("cancelada");
await clicar("Sair da conta"); await ate(tem("Esqueci a senha")); passo("saiu da conta");
console.log("erros no navegador:", erros.length ? erros : "nenhum"); sair(0);
