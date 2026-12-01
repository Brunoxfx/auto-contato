# Contratos · Produtiva Engenharia

App local para cadastrar prestadores de serviço e gerar o **Contrato de Prestação de Serviços** a partir do template oficial (`templates/original.docx`).

- Solte a foto/PDF do **RG (antigo ou CIN), CNH ou comprovante de residência**: os campos se preenchem sozinhos (OCR local com Tesseract, sem enviar dados para fora).
- **CEP** completa rua, bairro, cidade e UF pelo ViaCEP.
- **Função** escolhida preenche os serviços da Cláusula 1ª (funções novas ficam salvas).
- **Prévia ao vivo** do contrato enquanto você digita.
- Gera **PDF** (com LibreOffice) ou **DOCX** com o logo, cabeçalho e formatação originais.

## Rodar

```bash
npm install
npm run dev
```

Abra http://localhost:3000.

### PDF
A conversão para PDF usa o [LibreOffice](https://pt-br.libreoffice.org/baixe-ja/libreoffice-novo/) (gratuito). Sem ele instalado, o app entrega o `.docx`. Se instalou em outro local, defina `SOFFICE_PATH` em `.env.local`.

### OCR
Na primeira leitura o modelo de português do Tesseract é baixado e guardado em `data/tessdata` (depois funciona offline). Fotos nítidas, retas e bem iluminadas dão o melhor resultado; confira sempre os campos marcados com "confira".

## Template do contrato
Se o texto do contrato mudar, substitua `templates/original.docx` e rode:

```bash
npm run template
```

Isso gera `templates/contrato-base.docx` com os campos `{nome}`, `{cpf}`, `{endereco}`, `{naturalidade}`, `{funcao}`, a lista `{#servicos}` e `{data_extenso}`.

## Dados
SQLite em `data/app.db` (fora do git). Para backup, copie esse arquivo.

## Testes

```bash
npm test
```
