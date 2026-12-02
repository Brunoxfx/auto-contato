import { describe, expect, it } from "vitest";
import { detectarTipo, interpretar } from "./detect";
import { lerMrz } from "./parsers/rg";
import { cnpjValido, cpfValido, dataPorExtenso, erroPix, formatarEndereco, mascaraCpf, mascaraPix } from "../validators";

const v = (r: ReturnType<typeof interpretar>, campo: keyof typeof r.campos) => r.campos[campo]?.valor;

// Textos no formato que o Tesseract costuma devolver (com ruídos típicos).
const RG_ANTIGO = `
REPÚBLICA FEDERATIVA DO BRASIL
ESTADO DE SÃO PAULO
SECRETARIA DA SEGURANÇA PÚBLICA
CARTEIRA DE IDENTIDADE
REGISTRO GERAL 12.345.678-9    DATA DE EXPEDIÇÃO 10/05/2015
NOME
JOAO DA SILVA SANTOS
FILIAÇÃO
JOSE DA SILVA SANTOS
MARIA APARECIDA SANTOS
NATURALIDADE                    DATA DE NASCIMENTO
SAO PAULO - SP                  23/04/1988
DOC. ORIGEM SAO PAULO-SP CN:LV.A123/FLS.045/N.012345
CPF 529.982.247-25
`;

const CIN = `
REPÚBLICA FEDERATIVA DO BRASIL
CARTEIRA DE IDENTIDADE
Nome / Name
MARIA FERNANDA OLIVEIRA
Nome Social / Social Name
Sexo / Sex  F    Nacionalidade / Nationality  BRA
Data de Nascimento / Date of Birth
15/08/1992
Naturalidade / Place of Birth
RECIFE/PE
CPF / Personal Number
111.444.777-35
IDBRA1114447773<<<<<<<<<<<<<<<
9208155F3401018BRA<<<<<<<<<<<6
OLIVEIRA<<MARIA<FERNANDA<<<<<<<
`;

const CNH = `
REPÚBLICA FEDERATIVA DO BRASIL
MINISTÉRIO DA INFRAESTRUTURA
DEPARTAMENTO NACIONAL DE TRÂNSITO
CARTEIRA NACIONAL DE HABILITAÇÃO
NOME
CARLOS EDUARDO PEREIRA
DOC. IDENTIDADE / ÓRG. EMISSOR / UF
2O345678 SSP SP
CPF                 DATA NASCIMENTO
390.533.447-05      02/02/1985
FILIAÇÃO
ANTONIO PEREIRA
VALIDADE 10/10/2030   1ª HABILITAÇÃO 05/03/2005
`;

const CNH_NOVA = `
CARTEIRA NACIONAL DE HABILITAÇÃO
1 NOME E SOBRENOME
ANA PAULA COSTA
3 DATA, LOCAL E UF DE NASCIMENTO
07/11/1990, BELO HORIZONTE, MG
4d CPF 529.982.247-25
`;

const CONTA_LUZ = `
ENEL DISTRIBUIÇÃO SÃO PAULO
Av. Marcos Penteado de Ulhôa Rodrigues, 939 CEP 06460-040 Barueri SP
CNPJ 61.695.227/0001-93
CONTA DE ENERGIA ELÉTRICA
JOAO DA SILVA SANTOS
RUA DAS FLORES, 123 APTO 45 BLOCO B
JARDIM PAULISTA SAO PAULO SP CEP 01415-001
VENCIMENTO 15/12/2026   TOTAL A PAGAR R$ 187,40
CONSUMO 230 kWh
`;

describe("detecção do tipo", () => {
  it("reconhece cada documento", () => {
    expect(detectarTipo(RG_ANTIGO)).toBe("rg");
    expect(detectarTipo(CIN)).toBe("cin");
    expect(detectarTipo(CNH)).toBe("cnh");
    expect(detectarTipo(CNH_NOVA)).toBe("cnh");
    expect(detectarTipo(CONTA_LUZ)).toBe("comprovante");
    expect(detectarTipo("qualquer coisa")).toBe("desconhecido");
  });
});

describe("RG antigo", () => {
  const r = interpretar(RG_ANTIGO, 85);
  it("extrai os campos", () => {
    expect(v(r, "nome")).toBe("Joao da Silva Santos");
    expect(v(r, "rg")).toBe("12.345.678-9");
    expect(v(r, "naturalidade")).toBe("Sao Paulo/SP");
    expect(v(r, "data_nascimento")).toBe("23/04/1988");
    expect(v(r, "cpf")).toBe("529.982.247-25");
  });
});

describe("CIN", () => {
  const r = interpretar(CIN, 85);
  it("extrai os campos", () => {
    expect(v(r, "nome")).toBe("Maria Fernanda Oliveira");
    expect(v(r, "cpf")).toBe("111.444.777-35");
    expect(v(r, "data_nascimento")).toBe("15/08/1992");
    expect(v(r, "naturalidade")).toBe("Recife/PE");
  });
  it("lê a MRZ", () => {
    expect(lerMrz(CIN)).toEqual({ nome: "Maria Fernanda Oliveira", nascimento: "15/08/1992" });
  });
  it("usa a MRZ quando o rótulo do nome não foi lido", () => {
    const r2 = interpretar(CIN.replace("Nome / Name\nMARIA FERNANDA OLIVEIRA", ""), 85);
    expect(v(r2, "nome")).toBe("Maria Fernanda Oliveira");
  });
});

describe("CNH", () => {
  it("modelo antigo", () => {
    const r = interpretar(CNH, 85);
    expect(v(r, "nome")).toBe("Carlos Eduardo Pereira");
    expect(v(r, "cpf")).toBe("390.533.447-05");
    expect(v(r, "rg")).toBe("20345678 SSP SP");
    expect(v(r, "data_nascimento")).toBe("02/02/1985");
  });
  it("modelo novo com local de nascimento", () => {
    const r = interpretar(CNH_NOVA, 85);
    expect(v(r, "nome")).toBe("Ana Paula Costa");
    expect(v(r, "data_nascimento")).toBe("07/11/1990");
    expect(v(r, "naturalidade")).toBe("Belo Horizonte/MG");
    expect(v(r, "cpf")).toBe("529.982.247-25");
  });
});

describe("comprovante de residência", () => {
  const r = interpretar(CONTA_LUZ, 85);
  it("ignora o CEP da empresa e pega o do cliente", () => {
    expect(v(r, "cep")).toBe("01415-001");
    expect(v(r, "numero")).toBe("123");
    expect(v(r, "complemento")).toBe("APTO 45 BLOCO B");
  });
});

describe("CPF com ruído de OCR", () => {
  it("corrige O→0 e mantém confiança alta quando válido", () => {
    const r = interpretar("CARTEIRA DE IDENTIDADE\nCPF 529.982.247-2S", 70);
    expect(v(r, "cpf")).toBe("529.982.247-25");
    expect(r.campos.cpf!.confianca).toBeGreaterThanOrEqual(95);
  });
  it("CPF inválido (lido errado) não é preenchido", () => {
    const r = interpretar("CARTEIRA DE IDENTIDADE\nCPF 123.456.789-00", 90);
    expect(r.campos.cpf).toBeUndefined();
  });

  it("foto ruim não chuta RG nem data sem rótulo", () => {
    const r = interpretar("CARTEIRA DE IDENTIDADE\n4ae 23.481.552-7 x\n12/03/1961 ;;\nNOME\nJOSE DA SILVA", 52);
    expect(r.campos.rg).toBeUndefined();
    expect(r.campos.data_nascimento).toBeUndefined();
    expect(v(r, "nome")).toBe("Jose da Silva");
  });
});

describe("texto de foto real (com erros de OCR)", () => {
  // Como o Tesseract devolve uma foto de RG com fundo de segurança: rótulos trocados,
  // palavras coladas, sujeira nas pontas e sem o cabeçalho "REGISTRO GERAL".
  const SUJO = `
  ' ESTADO DE SÃO PAULO .
  12.345.678-9                                   10/05/2015
  NOVE
  | CARLOS ALBERTO MENDES .
  FILIACAO.
  PEDRO MENDES
  ANA LUCIA MENDES
  NATURAL1DADE                    DATADE NASCIMENTO
  CAMPINAS - SP                   14/09/1979
  —
  C P F 390.533.447-05
  `;
  const r = interpretar(SUJO, 62);
  it("ainda reconhece os campos", () => {
    expect(v(r, "nome")).toBe("Carlos Alberto Mendes");
    expect(v(r, "naturalidade")).toBe("Campinas/SP");
    expect(v(r, "data_nascimento")).toBe("14/09/1979");
    expect(v(r, "cpf")).toBe("390.533.447-05");
    expect(r.tipo).toBe("rg");
  });

  it("não confunde rótulo com naturalidade", () => {
    const r2 = interpretar("CARTEIRA DE IDENTIDADE\nNATURALIDADE\nDATADE NASCIMENTO\n14/09/1979", 80);
    expect(r2.campos.naturalidade).toBeUndefined();
  });

  it("documento sem cabeçalho ainda vira RG pelos campos", () => {
    const r3 = interpretar("NOME\nJOSE PEREIRA LIMA\nDATA DE NASCIMENTO\n01/02/1980\nCPF 529.982.247-25", 70);
    expect(v(r3, "nome")).toBe("Jose Pereira Lima");
    expect(v(r3, "cpf")).toBe("529.982.247-25");
    expect(r3.tipo).not.toBe("desconhecido");
  });
});

describe("dados bancários", () => {
  it("valida chave PIX por tipo", () => {
    expect(erroPix("cpf", "529.982.247-25")).toBe("");
    expect(erroPix("cpf", "529.982.247-24")).toBe("CPF inválido");
    expect(erroPix("cnpj", "11.222.333/0001-81")).toBe("");
    expect(erroPix("cnpj", "11.222.333/0001-80")).toBe("CNPJ inválido");
    expect(erroPix("email", "joao@email.com")).toBe("");
    expect(erroPix("email", "joao@")).not.toBe("");
    expect(erroPix("telefone", "(11) 91234-5678")).toBe("");
    expect(erroPix("telefone", "91234-5678")).not.toBe("");
    expect(erroPix("aleatoria", "123e4567-e89b-12d3-a456-426614174000")).toBe("");
    expect(erroPix("cpf", "")).toBe(""); // opcional
  });
  it("máscaras", () => {
    expect(mascaraPix("telefone", "11912345678")).toBe("(11) 91234-5678");
    expect(mascaraPix("cnpj", "11222333000181")).toBe("11.222.333/0001-81");
    expect(cnpjValido("11222333000181")).toBe(true);
  });
});

describe("validadores", () => {
  it("CPF", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(mascaraCpf("52998224725")).toBe("529.982.247-25");
  });
  it("data por extenso e endereço", () => {
    expect(dataPorExtenso("2026-12-01")).toBe("01 de Dezembro de 2026");
    expect(
      formatarEndereco({ logradouro: "Rua A", numero: "10", bairro: "Centro", cidade: "São Paulo", uf: "SP", cep: "01001000" }),
    ).toBe("Rua A, 10 – Centro, São Paulo - SP, 01001-000");
  });
});
