"use client";

import { useMemo, useRef, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Campo } from "./Campo";
import { BANCOS, rotuloBanco } from "@/lib/bancos";
import type { Prestador, TipoConta, TipoPix } from "@/lib/tipos";
import { cpfValido, erroPix, mascaraPix, soDigitos } from "@/lib/validators";

interface Props {
  p: Prestador;
  alterar: (k: keyof Prestador, v: string) => void;
  erros: Record<string, string>;
}

const TIPOS_CONTA: { valor: TipoConta; rotulo: string }[] = [
  { valor: "corrente", rotulo: "Corrente" },
  { valor: "poupanca", rotulo: "Poupança" },
  { valor: "pagamento", rotulo: "Pagamento" },
];

const TIPOS_PIX: { valor: Exclude<TipoPix, "">; rotulo: string; placeholder: string; modo?: "numeric" | "email" | "tel" }[] = [
  { valor: "cpf", rotulo: "CPF", placeholder: "000.000.000-00", modo: "numeric" },
  { valor: "telefone", rotulo: "Celular", placeholder: "(11) 91234-5678", modo: "tel" },
  { valor: "email", rotulo: "E-mail", placeholder: "nome@email.com", modo: "email" },
  { valor: "cnpj", rotulo: "CNPJ", placeholder: "00.000.000/0000-00", modo: "numeric" },
  { valor: "aleatoria", rotulo: "Aleatória", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" },
];

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Segmentos<T extends string>({ opcoes, valor, onChange, rotulo }: {
  opcoes: { valor: T; rotulo: string }[];
  valor: T;
  onChange: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-zinc-600">{rotulo}</span>
      <div role="radiogroup" aria-label={rotulo} className="flex flex-wrap gap-1 rounded-lg bg-zinc-100 p-1">
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={valor === o.valor}
            onClick={() => onChange(o.valor)}
            className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
              valor === o.valor ? "bg-white text-marinho shadow-sm" : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

function BancoCombobox({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [ativo, setAtivo] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const opcoes = useMemo(() => {
    const t = semAcento(busca.trim());
    return BANCOS.filter((b) => !t || b.codigo.startsWith(t) || semAcento(b.nome).includes(t)).slice(0, 8);
  }, [busca]);

  const escolher = (v: string) => {
    onChange(v);
    setAberto(false);
    input.current?.blur();
  };

  return (
    <div className="relative">
      <span className="mb-1.5 block text-xs font-medium text-zinc-600">Banco</span>
      <div className="relative">
        <input
          ref={input}
          value={aberto ? busca : valor}
          placeholder="Nome ou código: Nubank, 341…"
          role="combobox"
          aria-expanded={aberto}
          aria-controls="lista-bancos"
          onFocus={() => {
            setBusca("");
            setAtivo(0);
            setAberto(true);
          }}
          onBlur={() => {
            setTimeout(() => setAberto(false), 120);
            if (busca.trim() && !opcoes.length) onChange(busca.trim()); // banco fora da lista
          }}
          onChange={(e) => {
            setBusca(e.target.value);
            setAtivo(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setAtivo((a) => Math.min(a + 1, opcoes.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setAtivo((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (opcoes[ativo]) escolher(rotuloBanco(opcoes[ativo]));
              else if (busca.trim()) escolher(busca.trim());
            } else if (e.key === "Escape") setAberto(false);
          }}
          className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 pr-9 text-sm shadow-xs outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-bronze focus:ring-4 focus:ring-bronze-200/50"
        />
        <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-zinc-400" />
      </div>
      {aberto && opcoes.length > 0 && (
        <ul
          id="lista-bancos"
          role="listbox"
          className="scroll-fino absolute z-20 mt-1.5 max-h-64 w-full overflow-auto rounded-xl border border-zinc-200 bg-white p-1 shadow-lg shadow-marinho/5"
        >
          {opcoes.map((b, i) => (
            <li
              key={b.codigo}
              role="option"
              aria-selected={i === ativo}
              onMouseDown={(e) => {
                e.preventDefault();
                escolher(rotuloBanco(b));
              }}
              onMouseEnter={() => setAtivo(i)}
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm ${i === ativo ? "bg-bronze-50" : ""}`}
            >
              <Check className={`size-4 ${valor === rotuloBanco(b) ? "text-bronze" : "text-transparent"}`} />
              <span className="w-9 font-mono text-xs text-zinc-400">{b.codigo}</span>
              <span className="text-zinc-800">{b.nome}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Seção de dados bancários: banco, conta e chave PIX. */
export function DadosBancarios({ p, alterar, erros }: Props) {
  const tipoPix = TIPOS_PIX.find((t) => t.valor === p.pix_tipo) ?? TIPOS_PIX[0];
  const erroChave = erros.pix_chave || (soDigitos(p.pix_chave).length >= 11 || p.pix_chave.includes("@") ? erroPix(tipoPix.valor, p.pix_chave) : "");
  const podeUsarCpf = tipoPix.valor === "cpf" && cpfValido(p.cpf) && soDigitos(p.pix_chave) !== soDigitos(p.cpf);

  return (
    <>
      <div className="sm:col-span-2">
        <BancoCombobox valor={p.banco} onChange={(v) => alterar("banco", v)} />
      </div>
      <Campo label="Agência" valor={p.agencia} onValor={(v) => alterar("agencia", v.replace(/[^\dxX-]/g, "").slice(0, 6))} erro={erros.agencia} inputMode="numeric" placeholder="0001" />
      <Campo label="Conta com dígito" valor={p.conta} onValor={(v) => alterar("conta", v.replace(/[^\dxX-]/g, "").slice(0, 14))} erro={erros.conta} inputMode="numeric" placeholder="12345-6" />
      <div className="sm:col-span-2">
        <Segmentos rotulo="Tipo de conta" opcoes={TIPOS_CONTA} valor={p.tipo_conta} onChange={(v) => alterar("tipo_conta", v)} />
      </div>

      <div className="sm:col-span-2 mt-1 border-t border-zinc-100 pt-4">
        <Segmentos
          rotulo="Chave PIX"
          opcoes={TIPOS_PIX}
          valor={tipoPix.valor}
          onChange={(v) => {
            alterar("pix_tipo", v);
            // Atalho: tipo CPF já usa o CPF do prestador.
            alterar("pix_chave", v === "cpf" && cpfValido(p.cpf) ? soDigitos(p.cpf) : "");
          }}
        />
      </div>
      <div className="sm:col-span-2">
        <Campo
          label={`Chave (${tipoPix.rotulo})`}
          valor={mascaraPix(tipoPix.valor, p.pix_chave)}
          onValor={(v) => alterar("pix_chave", ["cpf", "cnpj", "telefone"].includes(tipoPix.valor) ? soDigitos(v) : v)}
          erro={erroChave || undefined}
          inputMode={tipoPix.modo}
          placeholder={tipoPix.placeholder}
          autoComplete="off"
          aDireita={p.pix_chave && !erroPix(tipoPix.valor, p.pix_chave) ? <Check className="size-4 text-emerald-500" /> : null}
        />
        {podeUsarCpf && (
          <button
            type="button"
            onClick={() => alterar("pix_chave", soDigitos(p.cpf))}
            className="mt-1.5 text-xs font-medium text-bronze hover:underline"
          >
            Usar o CPF do prestador como chave
          </button>
        )}
      </div>
    </>
  );
}
