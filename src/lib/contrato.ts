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

/** Converte .docx → .pdf com LibreOffice headless. Retorna null se não estiver instalado. */
export async function converterParaPdf(docx: Buffer): Promise<Buffer | null> {
  const soffice = caminhoSoffice();
  if (!soffice) return null;

  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "contrato-"));
  const nome = `${randomUUID()}.docx`;
  try {
    await fsp.writeFile(path.join(dir, nome), docx);
    // Perfil isolado: evita conflito com um LibreOffice aberto pelo usuário.
    const perfil = "file:///" + path.join(dir, "perfil").replace(/\\/g, "/");
    await run(
      soffice,
      [`-env:UserInstallation=${perfil}`, "--headless", "--convert-to", "pdf", "--outdir", dir, path.join(dir, nome)],
      { timeout: 60_000 },
    );
    return await fsp.readFile(path.join(dir, nome.replace(/\.docx$/, ".pdf")));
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
