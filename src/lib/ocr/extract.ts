import fs from "node:fs";
import path from "node:path";
import { createWorker, PSM, type Worker } from "tesseract.js";
import { PDFParse } from "pdf-parse";
import { variantes } from "./preprocess";
import { interpretar } from "./detect";
import type { ResultadoOcr } from "../tipos";

const CACHE = path.join(process.cwd(), "data", "tessdata");
const DEBUG = process.env.OCR_DEBUG === "1";
const PASTA_DEBUG = path.join(process.cwd(), "data", "ocr-debug");

/** Leitura boa o bastante para parar de tentar (ex.: nome + CPF válido + nascimento). */
const BOA = 10;
/** Abaixo disso, tenta a foto girada (documento fotografado de lado). */
const FRACA = 4;

// Um worker reaproveitado entre requisições (carregar o modelo "por" leva alguns segundos).
let workerPromise: Promise<Worker> | undefined;

function worker(): Promise<Worker> {
  if (!workerPromise) {
    fs.mkdirSync(CACHE, { recursive: true });
    workerPromise = createWorker("por", 1, { cachePath: CACHE }).then(async (w) => {
      await w.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
      });
      return w;
    });
    workerPromise.catch(() => (workerPromise = undefined));
  }
  return workerPromise;
}

// O Tesseract processa uma imagem por vez; enfileira para não misturar resultados.
let fila: Promise<unknown> = Promise.resolve();
function reconhecer(imagem: Buffer): Promise<{ texto: string; confianca: number }> {
  const tarefa = fila.then(async () => {
    const { data } = await (await worker()).recognize(imagem);
    return { texto: data.text, confianca: data.confidence };
  });
  fila = tarefa.catch(() => {});
  return tarefa;
}

type Leitura = ResultadoOcr & { pontos: number; variante: string; confiancaOcr: number };

/**
 * Foto → melhor leitura. Tenta versões tratadas da imagem (contraste local, cinza,
 * preto e branco) e, se ainda estiver fraco, a foto girada 90°/270°/180°.
 */
async function lerImagem(arquivo: Buffer): Promise<Leitura> {
  let melhor: Leitura | undefined;
  const tentar = async (graus: number) => {
    for await (const v of variantes(arquivo, graus)) {
      const { texto, confianca } = await reconhecer(v.imagem);
      const r = { ...interpretar(texto, confianca), variante: v.nome, confiancaOcr: Math.round(confianca) };
      if (DEBUG) salvarDebug(v.nome, v.imagem, r);
      if (!melhor || r.pontos > melhor.pontos || (r.pontos === melhor.pontos && r.confiancaOcr > melhor.confiancaOcr)) {
        melhor = r;
      }
      if (melhor.pontos >= BOA) return true;
    }
    return false;
  };

  if (await tentar(0)) return melhor!;
  for (const graus of [90, 270, 180]) {
    if (melhor!.pontos >= FRACA) break;
    if (await tentar(graus)) break;
  }
  return melhor!;
}

/** Imagem ou PDF → tipo + campos. PDFs com texto (CNH digital, faturas) dispensam o OCR. */
export async function lerDocumento(arquivo: Buffer, mime: string): Promise<Leitura> {
  const inicio = Date.now();
  const ehPdf = mime === "application/pdf" || arquivo.subarray(0, 5).toString() === "%PDF-";
  let leitura: Leitura;

  if (!ehPdf) {
    leitura = await lerImagem(arquivo);
  } else {
    const parser = new PDFParse({ data: new Uint8Array(arquivo) });
    try {
      const { text } = await parser.getText({ first: 2 });
      const doTexto = text.replace(/\s/g, "").length > 80 ? { ...interpretar(text, 98), variante: "pdf-texto", confiancaOcr: 98 } : null;
      if (doTexto && doTexto.pontos >= FRACA) {
        leitura = doTexto;
      } else {
        // PDF escaneado (ou só com cabeçalho em texto): renderiza a 1ª página e lê como foto.
        const shots = await parser.getScreenshot({ first: 1, desiredWidth: 2800, imageDataUrl: false });
        leitura = await lerImagem(Buffer.from(shots.pages[0].data));
        if (doTexto && doTexto.pontos > leitura.pontos) leitura = doTexto;
      }
    } finally {
      await parser.destroy();
    }
  }

  console.info(
    `[ocr] ${leitura.tipo} · ${Object.keys(leitura.campos).length} campos · ${leitura.pontos} pts · ` +
      `variante=${leitura.variante} · conf=${leitura.confiancaOcr} · ${leitura.texto.length} chars · ${Date.now() - inicio}ms`,
  );
  return leitura;
}

function salvarDebug(nome: string, imagem: Buffer, r: Leitura) {
  try {
    fs.mkdirSync(PASTA_DEBUG, { recursive: true });
    const base = path.join(PASTA_DEBUG, `${Date.now()}-${nome.replace(/[^\w]/g, "")}`);
    fs.writeFileSync(`${base}.png`, imagem);
    fs.writeFileSync(`${base}.txt`, `${JSON.stringify({ ...r, texto: undefined }, null, 2)}\n\n${r.texto}`);
  } catch {
    /* debug é opcional */
  }
}
