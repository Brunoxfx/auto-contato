export interface Prestador {
  id?: number;
  nome: string;
  cpf: string;
  rg: string;
  data_nascimento: string;
  naturalidade: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  funcao: string;
  servicos: string[];
  criado_em?: string;
  atualizado_em?: string;
}

export interface Funcao {
  id: number;
  nome: string;
  servicos: string[];
}

export const PRESTADOR_VAZIO: Prestador = {
  nome: "",
  cpf: "",
  rg: "",
  data_nascimento: "",
  naturalidade: "",
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  funcao: "",
  servicos: [],
};

export type TipoDocumento = "rg" | "cin" | "cnh" | "comprovante" | "desconhecido";

export type CampoOcr = keyof Pick<
  Prestador,
  "nome" | "cpf" | "rg" | "data_nascimento" | "naturalidade" | "cep" | "numero" | "complemento"
>;

export interface ResultadoOcr {
  tipo: TipoDocumento;
  campos: Partial<Record<CampoOcr, { valor: string; confianca: number }>>;
  texto: string;
}
