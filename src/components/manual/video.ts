/** Leitura do vídeo dentro do navegador: o arquivo nunca é enviado inteiro. */
import { LIMITES, type QuadroEnviado } from "@/lib/manual";

const TAXA = 16_000;

export async function abrirVideo(url: string): Promise<HTMLVideoElement> {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  await new Promise<void>((ok, erro) => {
    const limite = setTimeout(() => erro(new Error("tempo")), 120_000);
    v.onloadeddata = () => (clearTimeout(limite), ok());
    v.onerror = () => (clearTimeout(limite), erro(new Error("formato")));
  }).catch((e: Error) => {
    if (e.message === "tempo") {
      throw new Error("O vídeo demorou demais para abrir. Feche outros programas pesados e tente de novo.");
    }
    throw new Error(
      "Este navegador não conseguiu abrir o vídeo. Tente pelo Chrome atualizado ou grave em MP4 (no iPhone: Ajustes > Câmera > Formatos > Mais Compatível).",
    );
  });
  if (!v.videoWidth) throw new Error("Este arquivo não tem imagem, só som.");
  // Vídeos gravados no navegador/WhatsApp às vezes não informam a duração até irmos ao fim.
  if (!Number.isFinite(v.duration)) {
    await irPara(v, 1e7);
    if (!Number.isFinite(v.duration)) throw new Error("Não consegui medir a duração deste vídeo.");
  }
  return v;
}

function irPara(v: HTMLVideoElement, tempo: number): Promise<void> {
  return new Promise((ok, erro) => {
    if (Math.abs(v.currentTime - tempo) < 0.01 && v.readyState >= 2) return ok();
    const limite = setTimeout(() => erro(new Error("O computador demorou demais para ler o vídeo. Feche outros programas pesados e tente de novo.")), 90_000);
    v.onseeked = () => (clearTimeout(limite), ok());
    v.currentTime = tempo;
  });
}

export async function tirarFoto(
  v: HTMLVideoElement,
  tempo: number,
  maior: number,
  qualidade: number,
): Promise<string> {
  await irPara(v, Math.min(Math.max(tempo, 0), Math.max(v.duration - 0.05, 0)));
  const escala = Math.min(1, maior / Math.max(v.videoWidth, v.videoHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(v.videoWidth * escala);
  c.height = Math.round(v.videoHeight * escala);
  c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", qualidade);
}

export async function amostrarQuadros(v: HTMLVideoElement, andamento: (parte: number) => void): Promise<QuadroEnviado[]> {
  const n = Math.min(LIMITES.quadros, Math.max(8, Math.ceil(v.duration / 5)));
  const quadros: QuadroEnviado[] = [];
  for (let i = 0; i < n; i++) {
    const tempo = ((i + 0.5) * v.duration) / n;
    quadros.push({ tempo, jpeg: (await tirarFoto(v, tempo, 768, 0.6)).split(",")[1] });
    andamento((i + 1) / n);
  }
  return quadros;
}

/** Extrai o som e devolve pedaços WAV, cortados em pausas da fala. Vazio = vídeo sem som. */
export async function extrairAudio(arquivo: File): Promise<{ inicio: number; wav: Blob }[]> {
  const mono = await lerSom(arquivo);
  const pedacos: { inicio: number; wav: Blob }[] = [];
  let de = 0;
  while (mono.length - de > TAXA * 0.3) {
    let ate = Math.min(mono.length, de + LIMITES.pedacoAudio * TAXA);
    if (ate < mono.length) ate = pontoMaisSilencioso(mono, ate - 10 * TAXA, ate);
    pedacos.push({ inicio: de / TAXA, wav: wav(mono.subarray(de, ate)) });
    de = ate;
  }
  return pedacos;
}

/**
 * Lê só a trilha de som, aos poucos, direto do disco: um vídeo 4K de vários GB
 * ocupa a mesma memória que um pequeno. Devolve o som em 16 kHz mono.
 */
async function lerSom(arquivo: File): Promise<Float32Array> {
  const { ALL_FORMATS, AudioBufferSink, BlobSource, Input } = await import("mediabunny");
  const entrada = new Input({ source: new BlobSource(arquivo), formats: ALL_FORMATS });
  try {
    const trilhas = await entrada.getAudioTracks();
    if (!trilhas.length) return new Float32Array(0);
    // iPhones gravam também uma trilha de áudio espacial, que o navegador não abre.
    for (const trilha of trilhas) {
      if (!(await trilha.canDecode())) continue;
      const blocos: Float32Array[] = [];
      let fila: AudioBuffer[] = [];
      let segundos = 0;
      const descarregar = async () => {
        if (fila.length) blocos.push(await reduzir(fila));
        fila = [];
        segundos = 0;
      };
      for await (const { buffer, timestamp } of new AudioBufferSink(trilha).buffers()) {
        // Som que começa depois da imagem: completa com silêncio para os tempos baterem.
        if (!blocos.length && !fila.length && timestamp > 0) {
          blocos.push(new Float32Array(Math.round(timestamp * TAXA)));
        }
        fila.push(buffer);
        segundos += buffer.duration;
        if (segundos >= 30) await descarregar();
      }
      await descarregar();
      return juntar(blocos);
    }
  } catch (e) {
    console.warn("leitura aos poucos falhou, tentando carregar inteiro:", e);
  } finally {
    entrada.dispose();
  }

  if (arquivo.size <= LIMITES.arquivoInteiro) {
    try {
      const ctx = new OfflineAudioContext(1, 1, TAXA);
      return await reduzir([await ctx.decodeAudioData(await arquivo.arrayBuffer())]);
    } catch {
      /* cai no aviso abaixo */
    }
  }
  throw new Error("Este navegador não conseguiu ler o som do vídeo. Tente pelo Chrome atualizado.");
}

/** Junta trechos seguidos de som e converte para 16 kHz mono. */
async function reduzir(trechos: AudioBuffer[]): Promise<Float32Array> {
  const { sampleRate } = trechos[0];
  const amostras = trechos.reduce((n, t) => n + t.length, 0);
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.round((amostras / sampleRate) * TAXA)), TAXA);
  const junto = ctx.createBuffer(1, amostras, sampleRate);
  const saida = junto.getChannelData(0);
  let p = 0;
  for (const t of trechos) {
    for (let c = 0; c < t.numberOfChannels; c++) {
      const canal = t.getChannelData(c);
      for (let i = 0; i < canal.length; i++) saida[p + i] += canal[i] / t.numberOfChannels;
    }
    p += t.length;
  }
  const fonte = ctx.createBufferSource();
  fonte.buffer = junto;
  fonte.connect(ctx.destination);
  fonte.start();
  return (await ctx.startRendering()).getChannelData(0);
}

function juntar(blocos: Float32Array[]): Float32Array {
  const tudo = new Float32Array(blocos.reduce((n, b) => n + b.length, 0));
  let p = 0;
  for (const b of blocos) {
    tudo.set(b, p);
    p += b.length;
  }
  return tudo;
}

function pontoMaisSilencioso(a: Float32Array, de: number, ate: number): number {
  const janela = TAXA * 0.2;
  let melhor = ate;
  let menor = Infinity;
  for (let i = de; i + janela <= ate; i += janela / 2) {
    let soma = 0;
    for (let j = i; j < i + janela; j++) soma += a[j] * a[j];
    if (soma < menor) {
      menor = soma;
      melhor = i + janela / 2;
    }
  }
  return melhor;
}

function wav(a: Float32Array): Blob {
  const v = new DataView(new ArrayBuffer(44 + a.length * 2));
  const txt = (p: number, s: string) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  txt(0, "RIFF");
  v.setUint32(4, 36 + a.length * 2, true);
  txt(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, TAXA, true);
  v.setUint32(28, TAXA * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  txt(36, "data");
  v.setUint32(40, a.length * 2, true);
  for (let i = 0; i < a.length; i++) {
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, a[i])) * 0x7fff, true);
  }
  return new Blob([v], { type: "audio/wav" });
}
