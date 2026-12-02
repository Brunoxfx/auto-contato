"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertTriangle, Sparkles } from "lucide-react";

export interface OrigemCampo {
  doc: string; // "RG", "CNH", "ViaCEP"...
  confianca: number;
  chave: number; // muda a cada preenchimento para reiniciar a animação
}

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  valor: string;
  onValor: (v: string) => void;
  origem?: OrigemCampo;
  sugestao?: { valor: string; doc: string };
  onAceitarSugestao?: () => void;
  erro?: string;
  aDireita?: ReactNode;
  className?: string;
}

/** "da CNH", "do RG", "do ViaCEP". */
const artigo = (doc: string) => (/CNH|CIN/.test(doc) && !/RG/.test(doc) ? "da" : "do");

/** Input com rótulo, selo "do RG", destaque de baixa confiança e sugestão do OCR. */
export const Campo = forwardRef<HTMLInputElement, Props>(function Campo(
  { label, valor, onValor, origem, sugestao, onAceitarSugestao, erro, aDireita, className = "", ...resto },
  ref,
) {
  const duvidoso = origem && origem.confianca < 70;
  return (
    <label className={`group block ${className}`}>
      <span className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium text-zinc-600">
        {label}
        {origem && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
              duvidoso ? "bg-amber-50 text-amber-700" : "bg-bronze-50 text-bronze"
            }`}
          >
            {duvidoso ? <AlertTriangle className="size-3" /> : <Sparkles className="size-3" />}
            {duvidoso ? `confira · ${origem.doc}` : `${artigo(origem.doc)} ${origem.doc}`}
          </span>
        )}
      </span>
      <span className="relative block">
        <input
          ref={ref}
          key={origem?.chave}
          value={valor}
          onChange={(e) => onValor(e.target.value)}
          aria-invalid={!!erro}
          className={[
            "h-10 w-full rounded-lg border bg-white px-3 text-sm text-zinc-900 shadow-xs outline-none transition placeholder:text-zinc-400",
            "focus:border-bronze focus:ring-4 focus:ring-bronze-200/50",
            erro ? "border-red-400" : duvidoso ? "border-amber-400" : "border-zinc-200 hover:border-zinc-300",
            origem ? "anim-preenchido" : "",
            aDireita ? "pr-9" : "",
          ].join(" ")}
          {...resto}
        />
        {aDireita && <span className="absolute inset-y-0 right-3 flex items-center">{aDireita}</span>}
      </span>
      {erro && <span className="mt-1 block text-xs text-red-600">{erro}</span>}
      {sugestao && (
        <button
          type="button"
          onClick={onAceitarSugestao}
          className="mt-1 block max-w-full truncate text-left text-xs text-bronze hover:underline"
        >
          Usar {artigo(sugestao.doc)} {sugestao.doc}: <strong className="font-medium">{sugestao.valor}</strong>
        </button>
      )}
    </label>
  );
});
