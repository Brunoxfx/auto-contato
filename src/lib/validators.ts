export const soDigitos = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

export function cpfValido(cpf: string): boolean {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (base: string, pesoInicial: number) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return dv(d.slice(0, 9), 10) === Number(d[9]) && dv(d.slice(0, 10), 11) === Number(d[10]);
}

export function mascaraCpf(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

export function mascaraCep(v: string): string {
  const d = soDigitos(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export function mascaraData(v: string): string {
  const d = soDigitos(v).slice(0, 8);
  if (d.length > 4) return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  if (d.length > 2) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return d;
}

/** "dd/mm/aaaa" válido e entre 1900 e hoje. */
export function dataValida(v: string): boolean {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
  if (!m) return false;
  const [, dd, mm, aaaa] = m.map(Number);
  const dt = new Date(aaaa, mm - 1, dd);
  return (
    dt.getFullYear() === aaaa && dt.getMonth() === mm - 1 && dt.getDate() === dd &&
    aaaa >= 1900 && dt <= new Date()
  );
}

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

/** "2026-12-01" → "01 de Dezembro de 2026" */
export function dataPorExtenso(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")} de ${MESES[m - 1]} de ${a}`;
}

export function hojeIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export interface Endereco {
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
}

/** Mesmo formato do endereço da CONTRATANTE: "Rua X, 123 – Compl - Bairro, Cidade - UF, 00000-000" */
export function formatarEndereco(e: Endereco): string {
  const rua = [e.logradouro, e.numero].filter(Boolean).join(", ");
  const meio = [rua, e.complemento, e.bairro].filter(Boolean).join(" – ");
  const cidadeUf = [e.cidade, e.uf].filter(Boolean).join(" - ");
  const cep = e.cep ? mascaraCep(e.cep) : "";
  return [meio, cidadeUf, cep].filter(Boolean).join(", ");
}

/** "JOÃO DA SILVA" → "João da Silva" */
export function capitalizarNome(nome: string): string {
  const minusculas = new Set(["da", "de", "do", "das", "dos", "e"]);
  return nome
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((p, i) => (i > 0 && minusculas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}

export function cnpjValido(cnpj: string): boolean {
  const d = soDigitos(cnpj);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const resto = [...base].reduce((s, n, i) => s + Number(n) * pesos[i], 0) % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return dv(d.slice(0, 12)) === Number(d[12]) && dv(d.slice(0, 13)) === Number(d[13]);
}

export function mascaraTelefone(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function mascaraCnpj(v: string): string {
  const d = soDigitos(v).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

export type TipoChavePix = "cpf" | "cnpj" | "email" | "telefone" | "aleatoria" | "";

/** Chave como deve ser guardada: só dígitos para CPF/CNPJ/telefone, minúsculas no e-mail. */
export function normalizarPix(tipo: TipoChavePix, chave: string): string {
  if (tipo === "cpf" || tipo === "cnpj" || tipo === "telefone") return soDigitos(chave);
  if (tipo === "email" || tipo === "aleatoria") return chave.trim().toLowerCase();
  return chave.trim();
}

export function mascaraPix(tipo: TipoChavePix, chave: string): string {
  if (tipo === "cpf") return mascaraCpf(chave);
  if (tipo === "cnpj") return mascaraCnpj(chave);
  if (tipo === "telefone") return mascaraTelefone(chave);
  return chave;
}

/** Mensagem de erro da chave PIX, ou "" se estiver ok (vazia também é ok: é opcional). */
export function erroPix(tipo: TipoChavePix, chave: string): string {
  const c = normalizarPix(tipo, chave);
  if (!c) return "";
  if (tipo === "cpf" && !cpfValido(c)) return "CPF inválido";
  if (tipo === "cnpj" && !cnpjValido(c)) return "CNPJ inválido";
  if (tipo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return "E-mail inválido";
  if (tipo === "telefone" && !/^\d{10,11}$/.test(c)) return "Telefone com DDD: (11) 91234-5678";
  if (tipo === "aleatoria" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(c)) {
    return "Chave aleatória tem 32 caracteres no formato xxxxxxxx-xxxx-…";
  }
  return "";
}

const NOME_TIPO_CONTA: Record<string, string> = {
  corrente: "Conta corrente",
  poupanca: "Conta poupança",
  pagamento: "Conta pagamento",
};

const NOME_TIPO_PIX: Record<string, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "e-mail",
  telefone: "celular",
  aleatoria: "chave aleatória",
};

/** "260 – Nubank, Agência 0001, Conta corrente 12345-6" (vazio se nada foi informado). */
export function formatarDadosBancarios(p: { banco: string; agencia: string; conta: string; tipo_conta: string }): string {
  return [
    p.banco.trim(),
    p.agencia.trim() ? `Agência ${p.agencia.trim()}` : "",
    p.conta.trim() ? `${NOME_TIPO_CONTA[p.tipo_conta] ?? "Conta"} ${p.conta.trim()}` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/** "529.982.247-25 (CPF)" (vazio se não houver chave). */
export function formatarPix(p: { pix_tipo: string; pix_chave: string }): string {
  if (!p.pix_chave.trim()) return "";
  const tipo = p.pix_tipo as TipoChavePix;
  return `${mascaraPix(tipo, p.pix_chave)}${NOME_TIPO_PIX[tipo] ? ` (${NOME_TIPO_PIX[tipo]})` : ""}`;
}
