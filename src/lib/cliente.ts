"use client";

import { toast } from "sonner";
import type { ResultadoOcr, TipoDocumento } from "./tipos";

/** Arquivos soltos na tela de lista, entregues ao cadastro após a navegação. */
let pendentes: File[] = [];
export const guardarArquivosPendentes = (files: File[]) => (pendentes = files);
export const pegarArquivosPendentes = () => {
  const f = pendentes;
  pendentes = [];
  return f;
};

export const NOME_DOC: Record<TipoDocumento, string> = {
  rg: "RG",
  cin: "RG (CIN)",
  cnh: "CNH",
  comprovante: "comprovante",
  desconhecido: "documento",
};

export async function lerDocumento(arquivo: File): Promise<ResultadoOcr> {
  const fd = new FormData();
  fd.append("arquivo", arquivo);
  const r = await fetch("/api/ocr", { method: "POST", body: fd });
  const corpo = await r.json();
  if (!r.ok) throw new Error(corpo.erro ?? "Falha ao ler o documento");
  return corpo;
}

export interface ViaCep {
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean | string;
}

export async function buscarCep(cep: string): Promise<ViaCep | null> {
  const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  if (!r.ok) return null;
  const d = (await r.json()) as ViaCep;
  return d.erro ? null : d;
}

/** Baixa o contrato. Se pediu PDF e o servidor devolveu DOCX, avisa que falta o Word ou o LibreOffice. */
export async function baixarContrato(id: number, formato: "pdf" | "docx", data?: string) {
  const qs = new URLSearchParams({ formato, ...(data ? { data } : {}) });
  const r = await fetch(`/api/prestadores/${id}/contrato?${qs}`);
  if (!r.ok) throw new Error("Não consegui gerar o contrato");
  const blob = await r.blob();
  const nome = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? `contrato.${formato}`;
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: nome });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  if (formato === "pdf" && r.headers.get("X-Formato") === "docx") {
    toast.warning("Baixei o DOCX", {
      description: "Para gerar PDF é preciso o Microsoft Word ou o LibreOffice (gratuito) neste computador.",
      duration: 8000,
    });
  } else {
    toast.success(`${formato.toUpperCase()} gerado`, { description: nome });
  }
}
