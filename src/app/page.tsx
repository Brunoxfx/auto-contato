"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { toast } from "sonner";
import { ChevronRight, FileText, Loader2, Search } from "lucide-react";
import { Dropzone } from "@/components/Dropzone";
import { baixarContrato, guardarArquivosPendentes } from "@/lib/cliente";
import type { Prestador } from "@/lib/tipos";
import { mascaraCpf } from "@/lib/validators";

const iniciais = (nome: string) =>
  nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export default function Lista() {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [lista, setLista] = useState<Prestador[] | null>(null);
  const [gerando, setGerando] = useState<number | null>(null);
  const [geraPdf, setGeraPdf] = useState(true);
  const buscaRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then((s) => setGeraPdf(s.pdf)).catch(() => {});
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/prestadores?q=${encodeURIComponent(busca)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then(setLista)
        .catch(() => {});
    }, 120);
    return () => (clearTimeout(t), ctrl.abort());
  }, [busca]);

  // "/" foca a busca
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        buscaRef.current?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const comecarComArquivos = (files: File[]) => {
    guardarArquivosPendentes(files);
    router.push("/prestadores/novo");
  };

  const gerar = async (p: Prestador) => {
    setGerando(p.id!);
    try {
      await baixarContrato(p.id!, "pdf");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setGerando(null);
    }
  };

  const vazio = lista !== null && lista.length === 0 && !busca;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-8 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-marinho sm:text-3xl">Prestadores</h1>
        <p className="text-sm text-zinc-500">Cadastre em segundos e gere o contrato de prestação de serviços.</p>
      </div>

      {!geraPdf && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <b className="font-medium">Nenhum conversor de PDF encontrado.</b> Os contratos saem em DOCX por enquanto. Para
          gerar PDF, use um computador com o <b className="font-medium">Microsoft Word</b> instalado ou instale o{" "}
          <a href="https://pt-br.libreoffice.org/baixe-ja/libreoffice-novo/" target="_blank" rel="noreferrer" className="underline">
            LibreOffice
          </a>{" "}
          (gratuito) e reinicie o app.
        </div>
      )}

      <Dropzone onArquivos={comecarComArquivos} compacto={!vazio} />

      {!vazio && (
        <div className="relative mt-8 mb-4">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
          <input
            ref={buscaRef}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou CPF"
            className="h-11 w-full rounded-xl border border-zinc-200 bg-white pr-12 pl-10 text-sm shadow-xs outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-bronze focus:ring-4 focus:ring-bronze-200/50"
          />
          <kbd className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md border border-zinc-200 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">/</kbd>
        </div>
      )}

      {lista === null ? (
        <div className="grid h-40 place-items-center text-zinc-400">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : vazio ? (
        <p className="mt-6 text-center text-sm text-zinc-500">
          Nenhum prestador ainda. Solte um RG acima ou{" "}
          <Link href="/prestadores/novo" className="font-medium text-bronze hover:underline">preencha à mão</Link>.
        </p>
      ) : lista.length === 0 ? (
        <p className="py-12 text-center text-sm text-zinc-500">Ninguém encontrado para “{busca}”.</p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-cartao">
          {lista.map((p, i) => (
            <motion.li
              key={p.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.025, 0.3) }}
              className="group flex items-center gap-4 border-b border-zinc-100 px-4 py-3.5 transition last:border-0 hover:bg-bronze-50/40 sm:px-5"
            >
              <Link href={`/prestadores/${p.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-bronze-200 to-bronze-400 text-sm font-semibold text-white">
                  {iniciais(p.nome)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-zinc-900">{p.nome}</span>
                  <span className="block truncate text-xs text-zinc-500">
                    <span className="font-mono">{mascaraCpf(p.cpf)}</span>
                    {p.cidade && <> · {p.cidade}/{p.uf}</>}
                  </span>
                </span>
                {p.funcao && (
                  <span className="hidden rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-600 sm:inline">
                    {p.funcao}
                  </span>
                )}
              </Link>
              <button
                onClick={() => gerar(p)}
                disabled={gerando === p.id}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition hover:border-bronze-200 hover:text-marinho disabled:opacity-60"
              >
                {gerando === p.id ? <Loader2 className="size-3.5 animate-spin" /> : <FileText className="size-3.5" />}
                <span className="hidden sm:inline">{geraPdf ? "PDF" : "DOCX"}</span>
              </button>
              <ChevronRight className="hidden size-4 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-zinc-500 sm:block" />
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
