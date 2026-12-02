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
Na primeira leitura o modelo de português do Tesseract é baixado e guardado em `data/tessdata` (depois funciona offline).

Cada foto passa por: recorte automático do documento, remoção do fundo de segurança colorido (canal máximo de cor), ampliação e até 4 versões tratadas (contraste local, preto e branco…). Se a leitura vier fraca, a foto também é testada girada. Fica a melhor leitura. Confira sempre os campos marcados com "confira".

Quando nada é reconhecido, o chip do upload mostra **"ver o que foi lido"** com o texto bruto. Para depurar a fundo, rode com `OCR_DEBUG=1` (por exemplo em `.env.local`): as imagens tratadas e os textos de cada tentativa ficam em `data/ocr-debug/`.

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
