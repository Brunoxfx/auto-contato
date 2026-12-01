/**
 * Gera templates/contrato-base.docx a partir de templates/original.docx,
 * trocando os campos do CONTRATADO, a lista de serviços (Cláusula 1ª) e a data
 * por placeholders do docxtemplater. Logo, cabeçalho e estilos ficam intactos.
 *
 * Uso: npm run template  [caminho/do/original.docx]
 */
import fs from "node:fs";
import path from "node:path";
import PizZip from "pizzip";

const raiz = path.resolve(import.meta.dirname, "..");
const origem = process.argv[2] ?? path.join(raiz, "templates", "original.docx");
const destino = path.join(raiz, "templates", "contrato-base.docx");

const zip = new PizZip(fs.readFileSync(origem));
let xml = zip.file("word/document.xml")!.asText();

const FONTE = '<w:rFonts w:cstheme="minorHAnsi"/>';
const run = (texto: string, negrito = false) =>
  `<w:r><w:rPr>${FONTE}${negrito ? "<w:b/><w:bCs/>" : ""}</w:rPr><w:t xml:space="preserve">${texto}</w:t></w:r>`;

const textoDo = (p: string) =>
  (p.match(/<w:t[^>]*>[^<]*<\/w:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, "")).join("");

/** Mantém o <w:pPr> do parágrafo e troca todos os runs pelo conteúdo novo. */
const trocarRuns = (p: string, runs: string) => {
  const abertura = p.match(/^<w:p[^>]*>/)![0];
  const pPr = p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/)?.[0] ?? "";
  return `${abertura}${pPr}${runs}</w:p>`;
};

const CAMPOS: [RegExp, string, string][] = [
  [/^NOME:\s*$/, "NOME: ", "{nome}"],
  [/^CPF:\s*$/, "CPF: ", "{cpf}"],
  [/^ENDEREÇO:\s*$/, "ENDEREÇO: ", "{endereco}"],
  [/^NATURALIDADE:\s*$/, "NATURALIDADE: ", "{naturalidade}"],
  [/^FUNÇÃO:\s*$/, "FUNÇÃO: ", "{funcao}"],
];

const encontrados = new Set<string>();

xml = xml.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => {
  const texto = textoDo(p).trim();

  for (const [re, rotulo, tag] of CAMPOS) {
    if (re.test(texto)) {
      encontrados.add(tag);
      return trocarRuns(p, run(rotulo, true) + run(tag));
    }
  }

  // Linha "- " da Cláusula 1ª → um parágrafo por serviço (paragraphLoop)
  if (texto === "-" && !encontrados.has("servicos")) {
    encontrados.add("servicos");
    return [
      trocarRuns(p, run("{#servicos}")),
      trocarRuns(p, run("- {.}")),
      trocarRuns(p, run("{/servicos}")),
    ].join("");
  }

  if (/^São Paulo,\s*\d{1,2} de \S+ de \d{4}\.?$/.test(texto)) {
    encontrados.add("data");
    return trocarRuns(p, run("       São Paulo, {data_extenso}.", true));
  }

  return p;
});

const esperados = [...CAMPOS.map((c) => c[2]), "servicos", "data"];
const faltando = esperados.filter((e) => !encontrados.has(e));
if (faltando.length) {
  console.error("Não encontrei no template:", faltando.join(", "));
  process.exit(1);
}

zip.file("word/document.xml", xml);
fs.writeFileSync(destino, zip.generate({ type: "nodebuffer", compression: "DEFLATE" }));
console.log("Template gerado:", path.relative(raiz, destino));
