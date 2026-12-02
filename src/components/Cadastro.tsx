"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft, Check, CircleAlert, Download, FileText, Landmark, Loader2, MapPin, Trash2, UserRound, Briefcase, X,
} from "lucide-react";
import { Dropzone } from "./Dropzone";
import { Campo, type OrigemCampo } from "./Campo";
import { FuncaoCombobox } from "./FuncaoCombobox";
import { ListaServicos } from "./ListaServicos";
import { DadosBancarios } from "./DadosBancarios";
import { PreviaContrato } from "./PreviaContrato";
import { baixarContrato, buscarCep, lerDocumento, NOME_DOC, pegarArquivosPendentes } from "@/lib/cliente";
import { PRESTADOR_VAZIO, type CampoOcr, type Funcao, type Prestador, type ResultadoOcr } from "@/lib/tipos";
import { cpfValido, hojeIso, mascaraCep, mascaraCpf, mascaraData, soDigitos } from "@/lib/validators";

type Chave = keyof Prestador;

interface Upload {
  id: number;
  nome: string;
  status: "lendo" | "ok" | "erro";
  detalhe?: string;
  texto?: string; // texto bruto do OCR, para conferir quando nada foi reconhecido
}

let seq = 0;

export function Cadastro({ id }: { id: string }) {
  const router = useRouter();
  const novo = id === "novo";

  const [p, setP] = useState<Prestador>(PRESTADOR_VAZIO);
  const [carregando, setCarregando] = useState(!novo);
  const [origem, setOrigem] = useState<Partial<Record<Chave, OrigemCampo>>>({});
  const [sugestoes, setSugestoes] = useState<Partial<Record<Chave, { valor: string; doc: string }>>>({});
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [funcoes, setFuncoes] = useState<Funcao[]>([]);
  const [dataContrato, setDataContrato] = useState(hojeIso());
  const [erros, setErros] = useState<Record<string, string>>({});
  const [duplicado, setDuplicado] = useState<Prestador | null>(null);
  const [cepStatus, setCepStatus] = useState<"" | "buscando" | "ok" | "erro">("");
  const [ocupado, setOcupado] = useState<"" | "pdf" | "docx" | "salvar">("");
  const [aba, setAba] = useState<"form" | "previa">("form");
  const [textoAberto, setTextoAberto] = useState<string | null>(null);
  const numeroRef = useRef<HTMLInputElement>(null);
  const ultimoCep = useRef("");
  const pRef = useRef(p);
  pRef.current = p;

  // ---------- carregamento ----------
  useEffect(() => {
    fetch("/api/funcoes").then((r) => r.json()).then(setFuncoes).catch(() => {});
    if (novo) {
      const pendentes = pegarArquivosPendentes();
      if (pendentes.length) processarArquivos(pendentes);
      return;
    }
    fetch(`/api/prestadores/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Prestador) => {
        setP(d);
        ultimoCep.current = soDigitos(d.cep);
      })
      .catch(() => {
        toast.error("Prestador não encontrado");
        router.replace("/");
      })
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // ---------- edição ----------
  const alterar = (k: Chave, v: string | string[]) => {
    setP((atual) => ({ ...atual, [k]: v }));
    setOrigem((o) => (o[k] ? { ...o, [k]: undefined } : o));
    setSugestoes((s) => (s[k] ? { ...s, [k]: undefined } : s));
    if (erros[k]) setErros((e) => ({ ...e, [k]: "" }));
  };

  const preencher = (campos: Partial<Record<Chave, string>>, doc: string, confianca = 100) => {
    setP((atual) => ({ ...atual, ...campos }) as Prestador);
    setOrigem((o) => {
      const n = { ...o };
      for (const k of Object.keys(campos) as Chave[]) n[k] = { doc, confianca, chave: ++seq };
      return n;
    });
  };

  // ---------- CEP → ViaCEP ----------
  const consultarCep = useCallback(async (cep: string) => {
    const d = soDigitos(cep);
    if (d.length !== 8 || d === ultimoCep.current) return;
    ultimoCep.current = d;
    setCepStatus("buscando");
    try {
      const r = await buscarCep(d);
      if (!r) {
        setCepStatus("erro");
        return;
      }
      setCepStatus("ok");
      preencher({ logradouro: r.logradouro, bairro: r.bairro, cidade: r.localidade, uf: r.uf }, "ViaCEP");
      if (!pRef.current.numero) setTimeout(() => numeroRef.current?.focus(), 50);
    } catch {
      setCepStatus("erro");
    }
  }, []);

  // ---------- CPF duplicado ----------
  useEffect(() => {
    const d = soDigitos(p.cpf);
    if (!cpfValido(d)) return;
    const ctrl = new AbortController();
    fetch(`/api/prestadores?cpf=${d}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((x: Prestador | null) => setDuplicado(x && String(x.id) !== id ? x : null))
      .catch(() => {});
    return () => ctrl.abort();
  }, [p.cpf, id]);

  // ---------- OCR ----------
  const aplicarOcr = (r: ResultadoOcr) => {
    const doc = NOME_DOC[r.tipo];
    const atual = pRef.current;
    const novos: Partial<Record<Chave, string>> = {};
    const novasSugestoes: typeof sugestoes = {};

    // Nunca sobrescreve o que já está preenchido: valores diferentes viram sugestão.
    const comparavel = (s: string) => s.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    for (const [k, c] of Object.entries(r.campos) as [CampoOcr, { valor: string; confianca: number }][]) {
      if (k === "rg") continue; // campo RG não é mais usado no cadastro
      const atualV = String(atual[k] ?? "").trim();
      // Leitura duvidosa nunca entra sozinha no campo: aparece como "Usar do RG: …".
      if (c.confianca < 60) {
        if (comparavel(atualV) !== comparavel(c.valor)) novasSugestoes[k] = { valor: c.valor, doc };
      } else if (!atualV) novos[k] = c.valor;
      else if (comparavel(atualV) !== comparavel(c.valor)) novasSugestoes[k] = { valor: c.valor, doc };
    }

    setP((x) => ({ ...x, ...novos }) as Prestador);
    setOrigem((o) => {
      const n = { ...o };
      for (const k of Object.keys(novos) as CampoOcr[]) n[k] = { doc, confianca: r.campos[k]!.confianca, chave: ++seq };
      return n;
    });
    setSugestoes((s) => ({ ...s, ...novasSugestoes }));
    if (novos.cep) consultarCep(novos.cep);
    return Object.keys(novos).length;
  };

  async function processarArquivos(files: File[]) {
    for (const f of files) {
      const up: Upload = { id: ++seq, nome: f.name, status: "lendo" };
      setUploads((u) => [...u, up]);
      const atualizar = (x: Partial<Upload>) => setUploads((u) => u.map((i) => (i.id === up.id ? { ...i, ...x } : i)));
      try {
        const r = await lerDocumento(f);
        const n = aplicarOcr(r);
        const total = Object.keys(r.campos).filter((k) => k !== "rg").length;
        atualizar({
          status: total ? "ok" : "erro",
          detalhe: total
            ? `${NOME_DOC[r.tipo]} lido · ${n} campo${n === 1 ? "" : "s"}${total > n ? ` (+${total - n} sugest${total - n === 1 ? "ão" : "ões"})` : ""}`
            : r.texto.trim().length < 20
              ? "Não consegui ler texto nesta foto"
              : "Li o texto, mas não reconheci os campos",
          texto: r.texto, // sempre disponível em "ver o que foi lido"
        });
      } catch (e) {
        atualizar({ status: "erro", detalhe: (e as Error).message });
      }
    }
  }

  // ---------- salvar / gerar ----------
  async function salvar(): Promise<number | null> {
    const corpo = { ...p, servicos: p.servicos.filter((s) => s.trim()) };
    const r = await fetch(novo ? "/api/prestadores" : `/api/prestadores/${id}`, {
      method: novo ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    const d = await r.json();
    if (!r.ok) {
      setErros(d.erros ?? {});
      toast.error(d.erros ? Object.values(d.erros).join(" · ") : "Não consegui salvar");
      return null;
    }
    setErros({});
    setP(d);
    if (novo) router.replace(`/prestadores/${d.id}`, { scroll: false });
    return d.id;
  }

  async function acao(tipo: "pdf" | "docx" | "salvar") {
    if (ocupado) return;
    setOcupado(tipo);
    try {
      const novoId = await salvar();
      if (novoId == null) return;
      if (tipo === "salvar") toast.success("Prestador salvo");
      else await baixarContrato(novoId, tipo, dataContrato);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOcupado("");
    }
  }

  async function excluir() {
    if (!confirm(`Excluir ${p.nome || "este prestador"}? Essa ação não pode ser desfeita.`)) return;
    await fetch(`/api/prestadores/${id}`, { method: "DELETE" });
    toast.success("Prestador excluído");
    router.push("/");
  }

  // Ctrl+Enter gera o PDF
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        acao("pdf");
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const escolherFuncao = (nome: string, f?: Funcao) => {
    setP((x) => {
      const padroes = funcoes.map((fn) => JSON.stringify(fn.servicos));
      const servicosSaoPadrao = !x.servicos.some((s) => s.trim()) || padroes.includes(JSON.stringify(x.servicos));
      // Troca os serviços só se a pessoa ainda não personalizou a lista.
      return { ...x, funcao: nome, servicos: f && servicosSaoPadrao ? [...f.servicos] : x.servicos };
    });
  };

  const props = (k: Chave) => ({
    valor: String(p[k] ?? ""),
    origem: origem[k],
    sugestao: sugestoes[k],
    erro: erros[k],
    onAceitarSugestao: () => {
      const s = sugestoes[k];
      if (s) {
        preencher({ [k]: s.valor }, s.doc);
        setSugestoes((x) => ({ ...x, [k]: undefined }));
        if (k === "cep") consultarCep(s.valor);
      }
    },
  });

  if (carregando) {
    return (
      <div className="grid h-[60vh] place-items-center text-zinc-400">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  const cpfIncompleto = soDigitos(p.cpf).length === 11 && !cpfValido(p.cpf);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 sm:px-6 lg:pb-10">
      {/* Cabeçalho da página */}
      <div className="flex items-center justify-between gap-3 py-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="grid size-9 shrink-0 place-items-center rounded-lg text-zinc-500 transition hover:bg-white hover:text-zinc-900 hover:shadow-cartao" aria-label="Voltar">
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight text-marinho">
              {novo ? "Novo prestador" : p.nome || "Prestador"}
            </h1>
            <p className="text-sm text-zinc-500">
              {novo ? "Solte um documento ou preencha à mão; a prévia acompanha." : "Edite os dados e gere o contrato de novo quando quiser."}
            </p>
          </div>
        </div>
        {!novo && (
          <button onClick={excluir} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-zinc-500 transition hover:bg-red-50 hover:text-red-600">
            <Trash2 className="size-4" /> <span className="hidden sm:inline">Excluir</span>
          </button>
        )}
      </div>

      {/* Abas no celular */}
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-zinc-200/60 p-1 text-sm font-medium lg:hidden">
        {(["form", "previa"] as const).map((a) => (
          <button key={a} onClick={() => setAba(a)} className={`rounded-lg py-1.5 transition ${aba === a ? "bg-white text-marinho shadow-sm" : "text-zinc-500"}`}>
            {a === "form" ? "Dados" : "Prévia"}
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
        {/* ---------- Formulário ---------- */}
        <form
          onSubmit={(e) => (e.preventDefault(), acao("pdf"))}
          className={`space-y-5 ${aba === "previa" ? "hidden lg:block" : ""}`}
        >
          <div>
            <Dropzone onArquivos={processarArquivos} compacto={uploads.length > 0 || !novo} />
            <AnimatePresence initial={false}>
              {uploads.length > 0 && (
                <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="mt-3 flex flex-wrap gap-2">
                  {uploads.map((u) => (
                    <motion.li
                      key={u.id}
                      layout
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className={`inline-flex max-w-full items-center gap-2 rounded-full border py-1 pr-1.5 pl-2.5 text-xs ${
                        u.status === "erro" ? "border-amber-200 bg-amber-50 text-amber-800" : u.status === "ok" ? "border-bronze-200 bg-bronze-50 text-zinc-700" : "border-zinc-200 bg-white text-zinc-600"
                      }`}
                    >
                      {u.status === "lendo" ? <Loader2 className="size-3.5 animate-spin text-bronze" /> : u.status === "ok" ? <Check className="size-3.5 text-bronze" /> : <CircleAlert className="size-3.5" />}
                      <span className="truncate">
                        {u.status === "lendo" ? <>Lendo <b className="font-medium">{u.nome}</b>…</> : u.detalhe}
                      </span>
                      {u.texto !== undefined && (
                        <button type="button" onClick={() => setTextoAberto(textoAberto === u.texto ? null : u.texto!)} className="shrink-0 font-medium underline underline-offset-2">
                          ver o que foi lido
                        </button>
                      )}
                      {u.status !== "lendo" && (
                        <button type="button" aria-label="Dispensar" onClick={() => setUploads((x) => x.filter((i) => i.id !== u.id))} className="grid size-4 place-items-center rounded-full text-zinc-400 hover:bg-black/5 hover:text-zinc-700">
                          <X className="size-3" />
                        </button>
                      )}
                    </motion.li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
            {textoAberto !== null && (
              <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
                  <span>Texto que o OCR leu da foto (para conferir o que deu errado)</span>
                  <button type="button" onClick={() => setTextoAberto(null)} className="hover:text-zinc-800"><X className="size-3.5" /></button>
                </div>
                <pre className="scroll-fino max-h-48 overflow-auto font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-zinc-700">
                  {textoAberto.trim() || "(nenhum texto encontrado)"}
                </pre>
              </div>
            )}
          </div>

          <Secao icone={<UserRound className="size-4" />} titulo="Dados pessoais">
            <Campo label="Nome completo" {...props("nome")} onValor={(v) => alterar("nome", v)} placeholder="Como no documento" className="sm:col-span-2" autoComplete="off" />
            <div>
              <Campo
                label="CPF"
                {...props("cpf")}
                valor={mascaraCpf(p.cpf)}
                onValor={(v) => alterar("cpf", soDigitos(v).slice(0, 11))}
                erro={erros.cpf || (cpfIncompleto ? "CPF inválido" : undefined)}
                inputMode="numeric"
                placeholder="000.000.000-00"
                aDireita={cpfValido(p.cpf) ? <Check className="size-4 text-emerald-500" /> : null}
              />
              {duplicado && cpfValido(p.cpf) && soDigitos(duplicado.cpf) === soDigitos(p.cpf) && (
                <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                  Já cadastrado: <b className="font-medium">{duplicado.nome}</b> ·{" "}
                  <Link href={`/prestadores/${duplicado.id}`} className="font-medium underline">abrir</Link>
                </p>
              )}
            </div>
            <Campo label="Data de nascimento" {...props("data_nascimento")} valor={mascaraData(p.data_nascimento)} onValor={(v) => alterar("data_nascimento", mascaraData(v))} inputMode="numeric" placeholder="dd/mm/aaaa" />
            <Campo label="Naturalidade" {...props("naturalidade")} onValor={(v) => alterar("naturalidade", v)} placeholder="Cidade/UF" />
          </Secao>

          <Secao icone={<MapPin className="size-4" />} titulo="Endereço">
            <Campo
              label="CEP"
              {...props("cep")}
              valor={mascaraCep(p.cep)}
              onValor={(v) => {
                alterar("cep", soDigitos(v).slice(0, 8));
                setCepStatus("");
                if (soDigitos(v).length === 8) consultarCep(v);
              }}
              erro={cepStatus === "erro" ? "CEP não encontrado" : undefined}
              inputMode="numeric"
              placeholder="00000-000"
              aDireita={cepStatus === "buscando" ? <Loader2 className="size-4 animate-spin text-bronze" /> : cepStatus === "ok" ? <Check className="size-4 text-emerald-500" /> : null}
            />
            <Campo ref={numeroRef} label="Número" {...props("numero")} onValor={(v) => alterar("numero", v)} placeholder="123" />
            <Campo label="Rua / Avenida" {...props("logradouro")} onValor={(v) => alterar("logradouro", v)} className="sm:col-span-2" />
            <Campo label="Complemento" {...props("complemento")} onValor={(v) => alterar("complemento", v)} placeholder="Apto, bloco, casa…" />
            <Campo label="Bairro" {...props("bairro")} onValor={(v) => alterar("bairro", v)} />
            <Campo label="Cidade" {...props("cidade")} onValor={(v) => alterar("cidade", v)} />
            <Campo label="UF" {...props("uf")} onValor={(v) => alterar("uf", v.toUpperCase().slice(0, 2))} placeholder="SP" />
          </Secao>

          <Secao icone={<Briefcase className="size-4" />} titulo="Função e contrato">
            <div className="sm:col-span-2">
              <FuncaoCombobox funcoes={funcoes} valor={p.funcao} onEscolher={escolherFuncao} />
            </div>
            <div className="sm:col-span-2">
              <ListaServicos servicos={p.servicos} onChange={(s) => alterar("servicos", s)} />
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-600">Data do contrato</span>
              <input
                type="date"
                value={dataContrato}
                onChange={(e) => setDataContrato(e.target.value)}
                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm shadow-xs outline-none transition hover:border-zinc-300 focus:border-bronze focus:ring-4 focus:ring-bronze-200/50"
              />
            </label>
          </Secao>

          <Secao icone={<Landmark className="size-4" />} titulo="Dados bancários">
            <DadosBancarios p={p} alterar={alterar} erros={erros} />
          </Secao>

          {/* Ações */}
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-200 bg-white/90 p-3 backdrop-blur-md lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="mx-auto flex max-w-7xl items-center gap-2">
              <button
                type="submit"
                disabled={!!ocupado}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-marinho px-5 text-sm font-medium text-white shadow-lg shadow-marinho/15 transition hover:bg-marinho-700 disabled:opacity-70 lg:flex-none"
              >
                {ocupado === "pdf" ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
                Salvar e gerar PDF
                <kbd className="ml-1 hidden rounded border border-white/20 px-1.5 py-0.5 font-mono text-[10px] text-white/70 lg:inline">Ctrl ↵</kbd>
              </button>
              <button type="button" onClick={() => acao("docx")} disabled={!!ocupado} className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 disabled:opacity-70">
                {ocupado === "docx" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                <span className="hidden sm:inline">DOCX</span>
              </button>
              <button type="button" onClick={() => acao("salvar")} disabled={!!ocupado} className="hidden h-11 items-center rounded-xl px-4 text-sm font-medium text-zinc-600 transition hover:bg-white hover:text-zinc-900 sm:inline-flex">
                {ocupado === "salvar" ? <Loader2 className="size-4 animate-spin" /> : "Só salvar"}
              </button>
            </div>
          </div>
        </form>

        {/* ---------- Prévia ---------- */}
        <aside className={aba === "form" ? "hidden lg:block" : ""}>
          <div className="lg:sticky lg:top-22">
            <div className="mb-3 flex items-center justify-between text-xs text-zinc-500">
              <span className="font-medium tracking-wide uppercase">Prévia do contrato</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-400" /> ao vivo
              </span>
            </div>
            <div className="scroll-fino rounded-2xl bg-zinc-200/50 p-4 lg:max-h-[calc(100vh-8.5rem)] lg:overflow-y-auto sm:p-6">
              <PreviaContrato p={p} dataIso={dataContrato} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Secao({ icone, titulo, children }: { icone: React.ReactNode; titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-cartao sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-marinho">
        <span className="grid size-7 place-items-center rounded-lg bg-bronze-50 text-bronze">{icone}</span>
        {titulo}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}
