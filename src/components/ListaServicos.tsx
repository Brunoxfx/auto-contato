"use client";

import { Plus, X } from "lucide-react";

interface Props {
  servicos: string[];
  onChange: (s: string[]) => void;
}

/** Serviços da Cláusula 1ª: uma linha por serviço. */
export function ListaServicos({ servicos, onChange }: Props) {
  const itens = servicos.length ? servicos : [""];
  const alterar = (i: number, v: string) => onChange(itens.map((s, j) => (j === i ? v : s)));

  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-zinc-600">Serviços (Cláusula 1ª)</span>
      <ul className="space-y-2">
        {itens.map((s, i) => (
          <li key={i} className="group flex items-start gap-2">
            <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-bronze-400" />
            <textarea
              value={s}
              rows={1}
              placeholder="Descreva o serviço"
              onChange={(e) => alterar(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey) {
                  e.preventDefault();
                  const ul = e.currentTarget.closest("ul");
                  const novo = [...itens];
                  novo.splice(i + 1, 0, "");
                  onChange(novo);
                  requestAnimationFrame(() => ul?.querySelectorAll("textarea")[i + 1]?.focus());
                }
              }}
              className="field-sizing-content min-h-9 flex-1 resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm leading-snug shadow-xs outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-bronze focus:ring-4 focus:ring-bronze-200/50"
            />
            <button
              type="button"
              aria-label="Remover serviço"
              onClick={() => onChange(itens.filter((_, j) => j !== i))}
              className="mt-1.5 grid size-7 place-items-center rounded-md text-zinc-400 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-700 focus:opacity-100"
            >
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => onChange([...itens, ""])}
        className="mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-bronze hover:bg-bronze-50"
      >
        <Plus className="size-3.5" /> Adicionar serviço
      </button>
    </div>
  );
}
