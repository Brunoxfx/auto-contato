import { describe, expect, it } from "vitest";
import PizZip from "pizzip";
import { gerarDocx } from "./contrato";
import { PRESTADOR_VAZIO } from "./tipos";

const textoDoDocx = (buf: Buffer) => {
  const xml = new PizZip(buf).file("word/document.xml")!.asText();
  return (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? [])
    .map((p) => (p.match(/<w:t[^>]*>[^<]*<\/w:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, "")).join(""))
    .join("\n");
};

describe("contrato gerado", () => {
  const texto = textoDoDocx(
    gerarDocx(
      {
        ...PRESTADOR_VAZIO,
        nome: "Maria de Souza",
        cpf: "52998224725",
        naturalidade: "Recife/PE",
        logradouro: "Rua A",
        numero: "10",
        bairro: "Centro",
        cidade: "São Paulo",
        uf: "SP",
        cep: "01001000",
        funcao: "Pintor",
        servicos: ["Pintura interna", "Textura"],
        banco: "260 – Nubank",
        agencia: "0001",
        conta: "12345-6",
        tipo_conta: "poupanca",
        pix_tipo: "cpf",
        pix_chave: "52998224725",
      },
      "2026-12-01",
    ),
  );

  it("preenche os campos do contratado", () => {
    expect(texto).toContain("NOME: MARIA DE SOUZA");
    expect(texto).toContain("CPF: 529.982.247-25");
    expect(texto).toContain("ENDEREÇO: Rua A, 10 – Centro, São Paulo - SP, 01001-000");
    expect(texto).toContain("NATURALIDADE: Recife/PE");
    expect(texto).toContain(
      "FUNÇÃO: Pintor\nDADOS BANCÁRIOS: 260 – Nubank, Agência 0001, Conta poupança 12345-6\nCHAVE PIX: 529.982.247-25 (CPF)",
    );
    expect(texto).toContain("- Pintura interna\n- Textura");
    expect(texto).toContain("São Paulo, 01 de Dezembro de 2026.");
    expect(texto).not.toMatch(/\{[a-z_#/.]+\}/);
  });

  it("traz as correções do texto", () => {
    expect(texto).toContain("CNPJ: 51.500.839/0001-20");
    expect(texto).toContain("estabelecidas na cláusula 5ª.");
    expect(texto).not.toMatch(/^DO PRAZO$/m);
    expect(texto).toContain("CLÁUSULA 7ª – DA ALTERIDADE");
    expect(texto).not.toContain("CLÁUSULA 9ª");
    expect(texto).not.toContain("Fica ainda estabelecido");
    expect(texto).toContain("Fica expressamente reconhecido");
  });
});
