"use client";

import { useMemo, useRef, useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import type { Funcao } from "@/lib/tipos";

interface Props {
  funcoes: Funcao[];
  valor: string;
  onEscolher: (nome: string, funcao?: Funcao) => void;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function FuncaoCombobox({ funcoes, valor, onEscolher }: Props) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [ativo, setAtivo] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const termo = aberto ? busca : valor;
  const filtradas = useMemo(
    () => funcoes.filter((f) => semAcento(f.nome).includes(semAcento(busca.trim()))),
    [funcoes, busca],
  );
  const podeCriar = busca.trim() && !funcoes.some((f) => semAcento(f.nome) === semAcento(busca.trim()));
  const opcoes = [...filtradas.map((f) => ({ nome: f.nome, funcao: f as Funcao | undefined })), ...(podeCriar ? [{ nome: busca.trim(), funcao: undefined }] : [])];

  const escolher = (i: number) => {
    const o = opcoes[i];
    if (!o) return;
    onEscolher(o.nome, o.funcao);
    setAberto(false);
    input.current?.blur();
  };

  return (
    <div className="relative">
      <span className="mb-1.5 block text-xs font-medium text-zinc-600">Função</span>
      <div className="relative">
        <input
          ref={input}
          value={termo}
          placeholder="Pedreiro, eletricista…"
          onFocus={() => {
            setBusca("");
            setAtivo(0);
            setAberto(true);
          }}
          onBlur={() => setTimeout(() => setAberto(false), 120)}
          onChange={(e) => {
            setBusca(e.target.value);
            setAtivo(0);
            setAberto(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setAtivo((a) => Math.min(a + 1, opcoes.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setAtivo((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && aberto && opcoes.length) {
              e.preventDefault();
              escolher(ativo);
            } else if (e.key === "Escape") setAberto(false);
          }}
          role="combobox"
          aria-expanded={aberto}
          aria-controls="lista-funcoes"
          className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 pr-9 text-sm shadow-xs outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-bronze focus:ring-4 focus:ring-bronze-200/50"
        />
        <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-zinc-400" />
      </div>
      {aberto && opcoes.length > 0 && (
        <ul
          id="lista-funcoes"
          role="listbox"
          className="scroll-fino absolute z-20 mt-1.5 max-h-64 w-full overflow-auto rounded-xl border border-zinc-200 bg-white p-1 shadow-lg shadow-marinho/5"
        >
          {opcoes.map((o, i) => (
            <li
              key={o.nome + (o.funcao ? "" : "-novo")}
              role="option"
              aria-selected={i === ativo}
              onMouseDown={(e) => (e.preventDefault(), escolher(i))}
              onMouseEnter={() => setAtivo(i)}
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm ${
                i === ativo ? "bg-bronze-50 text-zinc-900" : "text-zinc-700"
              }`}
            >
              {o.funcao ? (
                <>
                  <Check className={`size-4 ${o.nome === valor ? "text-bronze" : "text-transparent"}`} />
                  <span className="flex-1">{o.nome}</span>
                  <span className="text-xs text-zinc-400">{o.funcao.servicos.length} serviço(s)</span>
                </>
              ) : (
                <>
                  <Plus className="size-4 text-bronze" />
                  <span>
                    Criar <strong className="font-medium">“{o.nome}”</strong>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
