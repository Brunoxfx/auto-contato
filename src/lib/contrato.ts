import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import type { Prestador } from "./tipos";
import { dataPorExtenso, formatarDadosBancarios, formatarEndereco, formatarPix, hojeIso, mascaraCpf } from "./validators";

const run = promisify(execFile);
const TEMPLATE = path.join(process.cwd(), "templates", "contrato-base.docx");

export function dadosDoContrato(p: Prestador, dataIso = hojeIso()) {
  return {
    nome: p.nome.toUpperCase(),
    cpf: mascaraCpf(p.cpf),
    endereco: formatarEndereco(p),
    naturalidade: p.naturalidade,
    funcao: p.funcao,
    dados_bancarios: formatarDadosBancarios(p),
    pix: formatarPix(p),
    servicos: p.servicos.filter((s) => s.trim()).length ? p.servicos.filter((s) => s.trim()) : [""],
    data_extenso: dataPorExtenso(dataIso),
  };
}

export function gerarDocx(p: Prestador, dataIso?: string): Buffer {
  const zip = new PizZip(fs.readFileSync(TEMPLATE));
  const doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true, nullGetter: () => "" });
  doc.render(dadosDoContrato(p, dataIso));
  return doc.getZip().generate({ type: "nodebuffer", compression: "DEFLATE" });
}

export function caminhoSoffice(): string | null {
  const candidatos = [
    process.env.SOFFICE_PATH,
    "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
    "/usr/bin/soffice",
    "/usr/local/bin/soffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
  ].filter(Boolean) as string[];
  return candidatos.find((c) => fs.existsSync(c)) ?? null;
}

let wordInstalado: Promise<boolean> | undefined;

/** Microsoft Word instalado no Windows (registrado para automação COM)? Resultado guardado. */
export function temWord(): Promise<boolean> {
  if (process.platform !== "win32" || process.env.PDF_MOTOR === "libreoffice") return Promise.resolve(false);
  wordInstalado ??= run("reg", ["query", "HKCR\\Word.Application\\CurVer"], { timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  return wordInstalado;
}

export type MotorPdf = "word" | "libreoffice";

/** Quem vai converter o PDF: o Word (mais fiel ao modelo, feito no Word) ou o LibreOffice. */
export async function motorPdf(): Promise<MotorPdf | null> {
  if (await temWord()) return "word";
  return caminhoSoffice() ? "libreoffice" : null;
}

/**
 * Script do PowerShell que abre o .docx no Word (invisível, só leitura) e exporta em PDF.
 * Os caminhos vão por variável de ambiente para não ter problema com aspas e acentos.
 */
const SCRIPT_WORD = `
$ErrorActionPreference = 'Stop'
$word = $null; $doc = $null
try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $doc = $word.Documents.Open($env:CONTRATO_DOCX, $false, $true, $false)
  $doc.ExportAsFixedFormat($env:CONTRATO_PDF, 17)
} finally {
  if ($doc) { $doc.Saved = $true; $doc.Close() }
  if ($word) { $word.Quit() }
}
`;

// O Word é um só por computador: uma conversão por vez.
let filaWord: Promise<unknown> = Promise.resolve();

function converterComWord(docxPath: string, pdfPath: string): Promise<void> {
  const tarefa = filaWord.then(() =>
    run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", SCRIPT_WORD], {
      timeout: 90_000,
      windowsHide: true,
      env: { ...process.env, CONTRATO_DOCX: docxPath, CONTRATO_PDF: pdfPath },
    }),
  );
  filaWord = tarefa.catch(() => {});
  return tarefa.then(() => undefined);
}

async function converterComLibreOffice(soffice: string, dir: string, docxPath: string): Promise<void> {
  // Perfil isolado: evita conflito com um LibreOffice aberto pelo usuário.
  const perfil = "file:///" + path.join(dir, "perfil").replace(/\\/g, "/");
  await run(soffice, [`-env:UserInstallation=${perfil}`, "--headless", "--convert-to", "pdf", "--outdir", dir, docxPath], {
    timeout: 60_000,
  });
}

/**
 * Converte .docx → .pdf pelo Microsoft Word ou, na falta dele, pelo LibreOffice.
 * Retorna null se nenhum dos dois estiver instalado (o app entrega o .docx).
 */
export async function converterParaPdf(docx: Buffer): Promise<Buffer | null> {
  const motor = await motorPdf();
  if (!motor) return null;

  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "contrato-"));
  const docxPath = path.join(dir, `${randomUUID()}.docx`);
  const pdfPath = docxPath.replace(/\.docx$/, ".pdf");
  try {
    await fsp.writeFile(docxPath, docx);
    try {
      if (motor === "word") await converterComWord(docxPath, pdfPath);
      else await converterComLibreOffice(caminhoSoffice()!, dir, docxPath);
    } catch (e) {
      // Word falhou (ex.: aviso de ativação aberto): tenta o LibreOffice, se houver.
      const soffice = caminhoSoffice();
      if (motor !== "word" || !soffice) throw e;
      console.warn("[pdf] Word falhou, tentando LibreOffice:", (e as Error).message);
      await converterComLibreOffice(soffice, dir, docxPath);
    }
    return await fsp.readFile(pdfPath);
  } finally {
    fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export function nomeArquivo(p: Prestador, ext: "pdf" | "docx") {
  const base = p.nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `contrato-${base || "prestador"}.${ext}`;
}
