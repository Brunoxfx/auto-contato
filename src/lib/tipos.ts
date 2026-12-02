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
  // Dados bancários (para pagamento)
  banco: string;
  agencia: string;
  conta: string;
  tipo_conta: TipoConta;
  pix_tipo: TipoPix;
  pix_chave: string;
  criado_em?: string;
  atualizado_em?: string;
}

export type TipoConta = "corrente" | "poupanca" | "pagamento";
export type TipoPix = "cpf" | "cnpj" | "email" | "telefone" | "aleatoria" | "";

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
  banco: "",
  agencia: "",
  conta: "",
  tipo_conta: "corrente",
  pix_tipo: "cpf",
  pix_chave: "",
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
