"use client";

import { useRef, useState } from "react";
import { FileScan, Upload } from "lucide-react";

interface Props {
  onArquivos: (files: File[]) => void;
  compacto?: boolean;
}

const ACEITOS = "image/*,application/pdf,.heic,.heif";
const aceito = (f: File) =>
  /^image\//.test(f.type) || f.type === "application/pdf" || /\.(jpe?g|png|webp|pdf|hei[cf])$/i.test(f.name);

export function Dropzone({ onArquivos, compacto }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);

  const receber = (lista: FileList | null) => {
    const files = Array.from(lista ?? []).filter(aceito);
    if (files.length) onArquivos(files);
  };

  return (
    <button
      type="button"
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setArrastando(true);
      }}
      onDragLeave={() => setArrastando(false)}
      onDrop={(e) => {
        e.preventDefault();
        setArrastando(false);
        receber(e.dataTransfer.files);
      }}
      className={[
        "group relative flex w-full items-center rounded-2xl border border-dashed text-left transition",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze",
        compacto ? "gap-4 px-5 py-4" : "flex-col justify-center gap-3 px-6 py-12 text-center",
        arrastando
          ? "border-bronze bg-bronze-50 ring-4 ring-bronze-200/50"
          : "border-zinc-300 bg-white hover:border-bronze-400 hover:bg-bronze-50/40",
      ].join(" ")}
    >
      <span
        className={[
          "grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-bronze-400 to-bronze text-white shadow-sm transition group-hover:scale-105",
          compacto ? "size-11" : "size-14",
        ].join(" ")}
      >
        {arrastando ? <Upload className="size-5" /> : <FileScan className={compacto ? "size-5" : "size-6"} />}
      </span>
      <span className="min-w-0">
        <span className={`block font-medium text-zinc-900 ${compacto ? "text-sm" : "text-base"}`}>
          {arrastando ? "Pode soltar" : "Solte o RG, CNH ou comprovante aqui"}
        </span>
        <span className="mt-0.5 block text-xs text-zinc-500">
          ou clique para escolher · foto ou PDF · os campos se preenchem sozinhos
        </span>
      </span>
      <input
        ref={input}
        type="file"
        accept={ACEITOS}
        multiple
        hidden
        onChange={(e) => {
          receber(e.target.files);
          e.target.value = "";
        }}
      />
    </button>
  );
}
