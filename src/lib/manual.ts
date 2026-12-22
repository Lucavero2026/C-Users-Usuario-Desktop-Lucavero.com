/** Tipos e limites do "Filmou, virou manual" (compartilhados entre navegador e servidor). */

export interface Trecho {
  inicio: number;
  fim: number;
  texto: string;
}

export interface QuadroEnviado {
  tempo: number;
  /** JPEG em base64, sem o prefixo data: */
  jpeg: string;
}

export interface PassoIA {
  titulo: string;
  descricao: string;
  tempo: number;
  atencao: string;
}

export interface ManualIA {
  titulo: string;
  objetivo: string;
  materiais: string[];
  cuidados: string[];
  passos: PassoIA[];
  conferencia: string[];
  duvidas: string[];
}

export const LIMITES = {
  /** duração máxima do vídeo, em segundos */
  duracao: 10 * 60,
  /** só vale para navegadores antigos, que precisam carregar o arquivo inteiro na memória */
  arquivoInteiro: 500 * 1024 * 1024,
  /** cada pedaço de áudio (WAV 16 kHz mono) precisa caber no limite de 4,5 MB da Vercel */
  pedacoAudio: 120,
  bytesAudio: 4_200_000,
  quadros: 24,
  /** soma máxima das imagens enviadas, em caracteres base64 */
  bytesQuadros: 3_200_000,
};
