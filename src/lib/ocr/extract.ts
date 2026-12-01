import fs from "node:fs";
import path from "node:path";
import { createWorker, PSM, type Worker } from "tesseract.js";
import { PDFParse } from "pdf-parse";
import { preprocessar } from "./preprocess";

const CACHE = path.join(process.cwd(), "data", "tessdata");

// Um worker reaproveitado entre requisições (carregar o modelo "por" leva alguns segundos).
let workerPromise: Promise<Worker> | undefined;

function worker(): Promise<Worker> {
  if (!workerPromise) {
    fs.mkdirSync(CACHE, { recursive: true });
    workerPromise = createWorker("por", 1, { cachePath: CACHE }).then(async (w) => {
      await w.setParameters({ tessedit_pageseg_mode: PSM.AUTO, preserve_interword_spaces: "1" });
      return w;
    });
    workerPromise.catch(() => (workerPromise = undefined));
  }
  return workerPromise;
}

async function ocrImagem(imagem: Buffer): Promise<{ texto: string; confianca: number }> {
  const w = await worker();
  const { data } = await w.recognize(await preprocessar(imagem));
  return { texto: data.text, confianca: data.confidence };
}

/** Imagem ou PDF → texto. PDFs com texto (CNH digital, faturas) dispensam o OCR. */
export async function extrairTexto(arquivo: Buffer, mime: string): Promise<{ texto: string; confianca: number }> {
  const ehPdf = mime === "application/pdf" || arquivo.subarray(0, 5).toString() === "%PDF-";
  if (!ehPdf) return ocrImagem(arquivo);

  const parser = new PDFParse({ data: new Uint8Array(arquivo) });
  try {
    const { text } = await parser.getText({ first: 2 });
    if (text.replace(/\s/g, "").length > 80) return { texto: text, confianca: 98 };

    // PDF escaneado: renderiza as primeiras páginas e passa no OCR.
    const shots = await parser.getScreenshot({ first: 2, desiredWidth: 2000, imageDataUrl: false });
    const partes = [];
    for (const p of shots.pages) partes.push(await ocrImagem(Buffer.from(p.data)));
    return {
      texto: partes.map((p) => p.texto).join("\n"),
      confianca: partes.reduce((s, p) => s + p.confianca, 0) / Math.max(partes.length, 1),
    };
  } finally {
    await parser.destroy();
  }
}
