# Plenária Meta

**Removedor local de metadados para fotos e vídeos · Local metadata remover for photos and videos**

Limpeza de **EXIF, GPS, XMP, IPTC, C2PA/JUMBF, ICC e tags de contêiner** direto no navegador — **sem upload, sem instalação e sem recodificar**.  
Strip **EXIF, GPS, XMP, IPTC, C2PA/JUMBF, ICC and container tags** in your browser — **no upload, no install, no re-encoding**.

> **Autoria e titularidade: Dev Vyctor** · © 2026 Plenária Meta · Todos os direitos reservados.
> Uso permitido; **cópia, plágio e clonagem proibidos**. Leia o arquivo [`LICENSE`](LICENSE) — os termos valem pelo simples acesso ou uso, mesmo sem baixá-lo.
> **Authorship and ownership: Dev Vyctor.** All rights reserved. Use allowed; copying, plagiarism and cloning prohibited. See [`LICENSE`](LICENSE) — the terms apply by merely accessing or using the project.

**Site oficial / Official site:** https://joaodev-sytem.github.io/PlenariaMeta/  
**Repositório / Repository:** https://github.com/joaodev-sytem/PlenariaMeta

**Idiomas / Languages:** [Português](#português) · [English](#english)

---

## Português

### Visão geral

O **Plenária Meta** é um site estático que roda inteiro no seu navegador. Os arquivos que você adiciona são lidos da sua pasta, limpos na memória do dispositivo e devolvidos como download. Não há conta, login, upload, cookies de rastreamento ou analytics.

- **100% local e offline:** nenhum arquivo sai do dispositivo; o site funciona sem enviar nada para a nuvem.
- **Grátis e sem instalação:** abra o site no navegador e comece a usar; não precisa criar conta.
- **Sem perda de qualidade:** imagens JPEG com orientação EXIF são giradas sem recodificar; vídeos são remuxados com cópia de fluxo.
- **Nacional e internacional:** interface e documentação em português do Brasil e inglês. O seletor de idioma fica no cabeçalho, entre a marca e o menu (globo + sigla PT-BR/EN-USA; padrão PT-BR), e a troca é imediata, sem recarregar a página.

### O que ele faz

- **Imagens (JPG, PNG/APNG, WebP, GIF):** remove EXIF (aparelho, data, GPS), XMP, IPTC, JUMBF/C2PA, perfil ICC, comentários, miniaturas, textos, chunks desconhecidos e dados anexados após o fim do arquivo. Em JPEG com orientação EXIF, a rotação é aplicada nos pixels com jpegtran, **sem recodificar**. Em WebP com orientação EXIF diferente de 1, a imagem é girada e regravada em WebP (qualidade 95%) para manter o formato e a posição.
- **Vídeos (MP4, M4V, MOV, WebM, MKV):** remove tags globais e de faixa (título, artista, localização, datas, software), capítulos, XMP, JUMBF/C2PA e outras caixas `uuid`, caixas `udta/meta`, SEI de codificador (x264/x265), nome do compressor, identificador de fornecedor (vendor) e marcador técnico AAC. O remux é feito com **cópia de fluxo**, sem recodificar vídeo nem áudio. Ficam o primeiro vídeo e o primeiro áudio; faixas extras, legendas e capítulos saem.
- **Mesmo formato e nome à escolha:** cada arquivo sai no mesmo formato enviado (MP4 → MP4, M4V → M4V, MOV → MOV, WebM → WebM, MKV → MKV, JPEG → JPEG, PNG/APNG → PNG/APNG, WebP → WebP, GIF → GIF). Por padrão recebe o nome `Plenária Meta 1.ext`, `Plenária Meta 2.ext`… em ordem de processamento (contador da sessão, não reinicia ao limpar a fila). Com a opção *Nome de arquivo de celular* marcada, recebe `IMG_AAAAMMDD_HHMMSS.ext` (imagens) ou `VID_AAAAMMDD_HHMMSS.ext` (vídeos) — só o nome, sem inventar EXIF. O Plenária Meta **não** fabrica EXIF, GPS, data ou aparelho falsos.
- **Downloads:** cada arquivo é baixado individualmente pelo botão *Download*, direto no formato original — sem pacote `.zip`.
- **Inspeção antes e depois:** a fila mostra o formato real reconhecido pela assinatura do arquivo, o tamanho e os metadados encontrados (EXIF/GPS, XMP, IPTC/Photoshop, ICC, JUMBF/C2PA, comentários, tags de vídeo etc.).

### Formatos e limites

| Tipo | Formatos aceitos | Limite por arquivo | Saída |
| --- | --- | --- | --- |
| Imagens | JPG/JPEG, PNG/APNG, WebP, GIF | 100 MB | mesmo formato enviado (WebP girado continua WebP) |
| Vídeos | MP4, M4V, MOV, WebM, MKV | 500 MB | mesmo formato enviado (MP4, M4V, MOV, WebM ou MKV) |

O formato é reconhecido pela **assinatura real do arquivo**, não pela extensão.

**Não suportados nesta versão:** HEIC/HEIF, AVIF, SVG, TIFF, BMP, 3GP, AVI, WMV, FLV e MPEG. Esses arquivos são recusados com aviso e não são processados.

**O que não é removido:** marcas-d'água visíveis ou invisíveis, esteganografia e qualquer informação codificada nos pixels ou no áudio. A retirada do perfil ICC pode alterar a cor em programas que usam perfis fora do sRGB. A limpeza de metadados não garante anonimato nem altera direitos autorais.

### Opções de limpeza

- **Corrigir orientação EXIF** (marcada por padrão) — aplica a rotação nos pixels antes de remover o EXIF (JPEG sem perda via jpegtran; WebP girado é regravado em WebP, qualidade 95%). Se desmarcada, a foto pode aparecer girada em alguns visualizadores.
- **Nome de arquivo de celular** (desmarcada por padrão) — renomeia a saída para `IMG_AAAAMMDD_HHMMSS.ext` ou `VID_AAAAMMDD_HHMMSS.ext`; desmarcada, a saída usa `Plenária Meta 1.ext`, `Plenária Meta 2.ext`… em ordem.

### Prova de funcionamento (ExifTool antes e depois)

Teste real com amostras de imagem e vídeo que contêm EXIF, GPS, XMP, IPTC, comentários, JUMBF/C2PA e tags de contêiner. Cada arquivo foi processado pelo **Plenária Meta** e a saída foi conferida com **ExifTool 13.71**. Comando usado para mostrar os grupos e nomes dos metadados (`-q` omite avisos; saída vazia = nenhum metadado nos campos consultados):

```bash
exiftool -a -G1 -s -q -Make -Model -Orientation -Software -ModifyDate \
  -GPS:All -Creator -Author -Comment -JUMBF:All -JSON:All \
  -Title -Artist -Encoder -LocationInformation -CompressorName \
  -VendorID -SoftwareVersion -MuxingApp -WritingApp arquivo
```

> Em MP4/M4V/MOV, `ModifyDate 0000:00:00 00:00:00` é o campo estrutural zerado do contêiner, não uma data pessoal. As tags técnicas de dimensão, codec e duração continuam no arquivo; o que sai são os metadados pessoais e de ferramenta.

#### JPG (JPEG)

**Antes:**
```text
[IFD0]          Make                            : DevPhone
[IFD0]          Model                           : Plenaria X1
[IFD0]          Orientation                     : Rotate 90 CW
[IFD0]          Software                        : DevTest 1.0
[IFD0]          ModifyDate                      : 2025:01:02 03:04:05
[GPS]           GPSLatitudeRef                  : South
[GPS]           GPSLatitude                     : 23 deg 33' 1.80"
[GPS]           GPSLongitudeRef                 : West
[GPS]           GPSLongitude                    : 46 deg 37' 59.88"
[XMP-dc]        Creator                         : Dev Teste
[File]          Comment                         : Comentario confidencial do autor
[File]          Comment                         : Lavc63.1.102
```

**Depois:**
```text
(vazio — nenhum metadado)
```

Tamanho: 13.185 → 14.200 bytes. Dimensões: 320×240 → 240×320 (rotação da orientação EXIF aplicada nos pixels, sem recodificar).

#### PNG

**Antes:**
```text
[IFD0]          Make                            : DevPhone
[IFD0]          Model                           : Plenaria X1
[IFD0]          Orientation                     : Horizontal (normal)
[PNG]           Software                        : DevTool 1.0
[IFD0]          Software                        : DevTest 1.0
[IFD0]          ModifyDate                      : 2025:01:02 03:04:05
[PNG]           ModifyDate                      : 2026:01:02 03:04:05
[GPS]           GPSLatitudeRef                  : South
[GPS]           GPSLatitude                     : 23 deg 33' 1.80"
[GPS]           GPSLongitudeRef                 : West
[GPS]           GPSLongitude                    : 46 deg 37' 59.88"
[PNG]           Author                          : Dev Teste
[PNG]           Comment                         : Segredo em iTXt
[JUMBF]         JUMDType                        : (c2pa)-0011-0010-800000aa00389b71
[JUMBF]         JUMDLabel                       : c2pa
[JSON]          C2PA                            : Dev Teste
[JSON]          Jumb                            : teste
[JSON]          C2PA                            : Dev Teste
[JSON]          Jumb                            : teste
```

**Depois:**
```text
(vazio — nenhum metadado)
```

Tamanho: 5.669 → 5.070 bytes. Dimensões preservadas: 200×150.

#### APNG

**Antes:**
```text
[IFD0]          Make                            : DevPhone
[IFD0]          Model                           : Plenaria X1
[IFD0]          Orientation                     : Horizontal (normal)
[IFD0]          Software                        : DevTest 1.0
[IFD0]          ModifyDate                      : 2025:01:02 03:04:05
[PNG]           Comment                         : Animacao com texto secreto
```

**Depois:**
```text
(vazio — nenhum metadado)
```

Tamanho: 1.400 → 1.195 bytes. Dimensões e animação preservadas: 64×48, 2 quadros.

#### WebP

**Antes:**
```text
[IFD0]          Make                            : DevPhone
[IFD0]          Model                           : Plenaria X1
[IFD0]          Orientation                     : Horizontal (normal)
[IFD0]          Software                        : DevTest 1.0
[IFD0]          ModifyDate                      : 2025:01:02 03:04:05
[GPS]           GPSLatitudeRef                  : South
[GPS]           GPSLatitude                     : 23 deg 33' 1.80"
[GPS]           GPSLongitudeRef                 : West
[GPS]           GPSLongitude                    : 46 deg 37' 59.88"
[XMP-dc]        Creator                         : Dev Teste
[JUMBF]         JUMDType                        : (c2pa)-0011-0010-800000aa00389b71
[JUMBF]         JUMDLabel                       : c2pa
[JSON]          C2PA                            : Dev Teste
[JSON]          Jumb                            : teste
[JSON]          C2PA                            : Dev Teste
[JSON]          Jumb                            : teste
```

**Depois:**
```text
(vazio — nenhum metadado)
```

Tamanho: 2.076 → 1.622 bytes. Dimensões preservadas: 96×64.

#### GIF

**Antes:**
```text
[File]          Comment                         : Comentario secreto do GIF
```

**Depois:**
```text
(vazio — nenhum metadado)
```

Tamanho: 7.732 → 7.584 bytes. Dimensões, quadros e duração preservados: 160×120, 2 quadros, 0,40 s. O GIF de teste também tinha blocos XMP e C2PA; o ExifTool lista o comentário, e a remoção dos demais blocos é conferida pela inspeção de bytes dos testes do projeto.

#### MP4

**Antes:**
```text
[QuickTime]     ModifyDate                      : 0000:00:00 00:00:00
[ItemList]      Comment                         : GPS -23.55,-46.63
[ItemList]      Title                           : Segredo de Viagem
[ItemList]      Artist                          : Dev Teste
[ItemList]      Encoder                         : Lavf63.1.102
[UserData]      LocationInformation             : (none) Role=shooting Lat=12.34000 Lon=-56.78000 Alt=0.00 Body=earth Notes=
[Track1]        CompressorName                  : Lavc63.1.102 libx264
```

**Depois:**
```text
[QuickTime]     ModifyDate                      : 0000:00:00 00:00:00
```

Tamanho: 223.361 → 222.353 bytes. Dimensões e duração preservadas: 320×240, 2,00 s.

#### M4V

**Antes:**
```text
[QuickTime]     ModifyDate                      : 0000:00:00 00:00:00
[ItemList]      Comment                         : GPS -23.55,-46.63
[ItemList]      Title                           : Segredo de Viagem
[ItemList]      Artist                          : Dev Teste
[ItemList]      Encoder                         : Lavf63.1.102
[UserData]      LocationInformation             : (none) Role=shooting Lat=12.34000 Lon=-56.78000 Alt=0.00 Body=earth Notes=
[Track1]        CompressorName                  : Lavc63.1.102 libx264
```

**Depois:**
```text
[QuickTime]     ModifyDate                      : 0000:00:00 00:00:00
```

Tamanho: 223.361 → 222.353 bytes. Dimensões e duração preservadas: 320×240, 2,00 s. Saída no mesmo formato: `.m4v`.

#### MOV

**Antes:**
```text
[QuickTime]     ModifyDate                      : 0000:00:00 00:00:00
[UserData]      Comment                         : local
[UserData]      Title                           : Segredo MOV
[UserData]      Artist                          : Dev Teste
[Track1]        CompressorName                  : Lavc63.1.102 libx264
[Track1]        VendorID                        : FFmpeg
[UserData]      SoftwareVersion                 : Lavf63.1.102
```

**Depois:**
```text
[QuickTime]     ModifyDate                      : 0000:00:00 00:00:00
```

Tamanho: 223.340 → 222.469 bytes. Dimensões e duração preservadas: 320×240, 2,00 s.

#### WebM

**Antes:**
```text
[Matroska]      Comment                         : local webm
[Info]          Title                           : Segredo WEBM
[Matroska]      Artist                          : Dev Teste
[Matroska]      Encoder                         : Lavf63.1.102
[Track1]        Encoder                         : Lavc63.1.102 libvpx-vp9
[Track2]        Encoder                         : Lavc63.1.102 libopus
[Info]          MuxingApp                       : Lavf63.1.102
[Info]          WritingApp                      : Lavf63.1.102
```

**Depois:**
```text
(vazio — nenhum metadado)
```

Tamanho: 73.740 → 73.541 bytes. Dimensões e duração preservadas: 320×240, 2,01 s.

#### MKV

**Antes:**
```text
[Matroska]      Comment                         : local mkv
[Info]          Title                           : Segredo MKV
[Matroska]      Artist                          : Dev Teste
[Matroska]      Encoder                         : Lavf63.1.102
[Track1]        Encoder                         : Lavc libx264
[Track2]        Encoder                         : Lavc aac
[Info]          MuxingApp                       : Lavf63.1.102
[Info]          WritingApp                      : Lavf63.1.102
```

**Depois:**
```text
(vazio — nenhum metadado)
```

Tamanho: 221.835 → 221.050 bytes. Dimensões e duração preservadas: 320×240, 2,02 s.

#### Resumo dos testes

| Formato | Antes | Depois | Dimensão/duração | ExifTool depois |
| --- | --- | --- | --- | --- |
| JPG | 13.185 bytes | 14.200 bytes | 320×240 → 240×320 (girado) | vazio |
| PNG | 5.669 bytes | 5.070 bytes | 200×150 preservada | vazio |
| APNG | 1.400 bytes | 1.195 bytes | 64×48, 2 quadros preservados | vazio |
| WebP | 2.076 bytes | 1.622 bytes | 96×64 preservada | vazio |
| GIF | 7.732 bytes | 7.584 bytes | 160×120, 2 quadros, 0,40 s preservados | vazio |
| MP4 | 223.361 bytes | 222.353 bytes | 320×240, 2,00 s preservados | só `ModifyDate` zerado |
| M4V | 223.361 bytes | 222.353 bytes | 320×240, 2,00 s preservados | só `ModifyDate` zerado |
| MOV | 223.340 bytes | 222.469 bytes | 320×240, 2,00 s preservados | só `ModifyDate` zerado |
| WebM | 73.740 bytes | 73.541 bytes | 320×240, 2,01 s preservados | vazio |
| MKV | 221.835 bytes | 221.050 bytes | 320×240, 2,02 s preservados | vazio |

### Como usar

#### 1. Abrir o site

**Pelo navegador (mais simples):** acesse https://joaodev-sytem.github.io/PlenariaMeta/ — não precisa baixar nem instalar nada. O site é servido pelo GitHub Pages direto de `main`.

**Localmente:** o Plenária Meta precisa ser servido por HTTP — **não abra o `index.html` direto pelo disco** (`file://`), porque o navegador bloqueia módulos, fontes e o motor de vídeo nesse modo. Se você abrir por engano, o site mostra um aviso explicando o que fazer.

**No Windows (recomendado para uso local):** dê dois cliques em **`Iniciar-Plenaria-Meta.bat`**. O atalho:

1. confere se há Python ou Node instalado na máquina;
2. sobe um servidor local na porta `4273` (se estiver ocupada, tenta `4274`, `4275`… até achar uma livre), servindo apenas a pasta do projeto;
3. abre o navegador no endereço certo (`http://localhost:4273` ou a porta livre escolhida).

Para encerrar, feche a janela preta do servidor (ou pressione `Ctrl+C` nela).

**Por linha de comando (qualquer sistema):**

```bash
# com Python 3
python -m http.server 4273 --bind 127.0.0.1

# ou com Node.js
npx --yes http-server . -p 4273 -a 127.0.0.1 -c-1
```

Depois abra `http://localhost:4273` no navegador (ou use `python servidor-local.py` / `node servidor-local.mjs`, que já escolhem uma porta livre e abrem o navegador).

**Publicação estática:** como o projeto é só HTML, CSS, JS e arquivos estáticos (sem build), também pode ser hospedado em qualquer serviço de páginas estáticas (GitHub Pages, Cloudflare Pages, Netlify etc.) mantendo a estrutura de pastas.

#### 2. Limpar arquivos

1. **Adicione arquivos:** arraste fotos ou vídeos para a área do cofre, clique em *Escolher arquivos* ou cole com `Ctrl` + `V`.
2. **Confira a inspeção:** cada item mostra o formato real, o tamanho e os metadados encontrados. Formatos não suportados aparecem como *Ignorado*, com o motivo.
3. **Confira as opções:** *Corrigir orientação EXIF* e *Nome de arquivo de celular* (veja [Opções de limpeza](#opções-de-limpeza)).
4. **Clique em *Limpar tudo*:** os arquivos são processados um por um e saem no mesmo formato enviado. O botão *Download* de cada item libera o arquivo selado individualmente, sem pacote `.zip`.

#### 3. Contato

No canto inferior direito há um botão flutuante de chat. Ao clicar (ou tocar), sobem as opções **WhatsApp** — +55 81 7330-0288, abre `https://wa.me/558173300288` em nova aba —, **E-mail** (`mailto:adjobs.suporte@gmail.com`) e **YouTube** — `@ocauapablo`, abre `https://www.youtube.com/@ocauapablo` em nova aba. O botão fecha com outro clique, com `Esc` ou clicando fora. O contato só abre o aplicativo ou site de sua escolha quando você clica; o site continua sem enviar nada sozinho.

#### 4. Requisitos do navegador

Chrome, Edge, Firefox ou Safari atuais, com JavaScript, módulos ES e WebAssembly habilitados. O primeiro vídeo da sessão carrega o motor local de vídeo (WebAssembly, cerca de 35 MB) do próprio site; por isso demora um pouco mais e depois fica rápido. Tudo funciona offline depois de a página estar carregada.

> **Dica:** mantenha sempre uma cópia dos arquivos originais e confira o resultado antes de compartilhar.

### Estrutura do projeto

```text
Plenaria-Meta/
├─ index.html                    Página única do site (inclui Termos, Privacidade, Créditos e Ajuda)
├─ css/styles.css                Estilos (design art-déco "cofre/plenária", fontes locais)
├─ js/
│  ├─ app.js                     Interface: fila, opções, processamento, downloads e modais
│  ├─ sniff.js                   Reconhecimento de formato pela assinatura do arquivo
│  ├─ images.js                  Limpeza e análise de JPEG, PNG/APNG, WebP e GIF
│  ├─ video.js                   Motor local de vídeo + análise/pós-processamento MP4/MOV/WebM/MKV
│  ├─ crc32.js                   Cálculo de CRC-32 próprio (pós-processamento WebM/MKV)
│  ├─ i18n.js                    Seletor de idioma (PT-BR/EN-USA) e tradução em tempo de execução
│  └─ i18n-data.js               Textos, atributos e mensagens traduzidos para inglês
├─ assets/fonts/                 Fontes locais (Fraunces, Manrope, DM Mono) + licenças OFL
├─ vendor/
│  ├─ ffmpeg/                    FFmpeg.wasm 0.13.0 (motor local de vídeo) + licenças
│  └─ jpegtran/                  @chimok/jpegtran-js 0.9.1 (rotação JPEG sem perda) + licença
├─ Iniciar-Plenaria-Meta.bat       Atalho para Windows: escolhe Python ou Node e abre o site
├─ servidor-local.py             Servidor local em Python 3 (sem dependências, só 127.0.0.1, porta 4273+)
├─ servidor-local.mjs            Servidor local em Node.js (sem dependências, só 127.0.0.1, porta 4273+)
├─ robots.txt                    Diretrizes para buscadores + URL do sitemap
├─ sitemap.xml                   Mapa do site para indexação em buscadores
├─ LICENSE                       Licença Plenária Meta 1.0 — Uso Permitido; Cópia, Plágio e Clonagem Proibidos
├─ README.md                     Este arquivo (Português e English)
├─ .nojekyll                     Evita processamento Jekyll no GitHub Pages
├─ .gitattributes                Mantém CRLF no .bat e marca binários (wasm/woff2)
└─ .gitignore                    Ignora arquivos locais (testes, rascunhos, relatórios)
```

Não é necessário instalar dependências nem rodar build: todos os arquivos necessários já estão no projeto.

### Privacidade

- **Zero coleta:** sem cadastro, cookies próprios, analytics, pixels ou anúncios.
- **Zero upload:** os arquivos nunca saem do seu dispositivo. O motor de vídeo, o jpegtran e as fontes são carregados do próprio site, não de CDNs externas.
- **Sem armazenamento:** a fila e as opções vivem só na memória da aba e desaparecem ao recarregar ou fechar.
- Se o site for publicado em uma hospedagem estática, o provedor pode registrar dados técnicos de acesso (IP, navegador, horário) por conta própria; o Plenária Meta não recebe nem usa esses registros.

A íntegra está na Política de Privacidade, dentro do próprio site (rodapé → *Privacidade*).

### Termos de uso (resumo)

O Plenária Meta é fornecido **"no estado em que se encontra"**, e o uso é **por sua conta e risco**. O autor não responde por perdas, danos, corrupção de mídia ou alteração de cores. Você é responsável pelos arquivos que processa e pelo uso que faz deles, e não deve usá-lo para ilícitos, fraude ou violação de direitos de terceiros.

A íntegra está nos Termos de Uso, dentro do próprio site (rodapé → *Termos de Uso*).

### Créditos e licenças de terceiros

O Plenária Meta é uma obra de **Dev Vyctor**. Os componentes abaixo são de terceiros, permanecem sob suas próprias licenças e são creditados no site (rodapé → *Créditos e licenças*) e nos arquivos originais:

| Componente | Uso | Licença | Créditos |
| --- | --- | --- | --- |
| `@ffmpeg/ffmpeg` 0.13.0 | Carregador e worker do motor local de vídeo | MIT | © 2019 Jerome Wu e contribuidores — `vendor/ffmpeg/LICENSE-ffmpeg.txt` |
| `@ffmpeg/core` 0.13.0 | FFmpeg compilado para WebAssembly (single-thread) | GPL-2.0-or-later | © equipe FFmpeg e contribuidores — `vendor/ffmpeg/GPL-2.0.txt` e `vendor/ffmpeg/LICENSE-ffmpeg-core.txt` |
| `@chimok/jpegtran-js` 0.9.1 | Rotação/espelhamento de JPEG sem perda | MIT + IJG (libjpeg) | © SpotlightOn e contribuidores; © Independent JPEG Group — `vendor/jpegtran/LICENSE` |
| Fraunces | Tipografia | SIL OFL 1.1 | © 2018 The Fraunces Project Authors — `assets/fonts/OFL-Fraunces.txt` |
| Manrope | Tipografia | SIL OFL 1.1 | © 2018 The Manrope Project Authors — `assets/fonts/OFL-Manrope.txt` |
| DM Mono | Tipografia | SIL OFL 1.1 | © 2020 The DM Mono Project Authors — `assets/fonts/OFL-DMMono.txt` |

O Plenária Meta usa o FFmpeg como ferramenta separada, executada localmente pelo navegador; não é derivado do FFmpeg nem endossado pela equipe FFmpeg. Se você redistribuir o projeto com esses componentes, mantenha os avisos e licenças correspondentes.

### Licença do projeto

O código próprio, o design, os textos, a identidade visual e a documentação do Plenária Meta estão sob a **Licença Plenária Meta 1.0 — Uso Permitido; Cópia, Plágio e Clonagem Proibidos** (arquivo [`LICENSE`](LICENSE)):

- **Permitido:** usar o Plenária Meta para processar arquivos próprios ou autorizados e manter uma cópia para uso pessoal.
- **Proibido:** copiar, reproduzir, **plagiar, clonar**, modificar, redistribuir, publicar, vender ou criar obras derivadas sem autorização prévia, expressa e por escrito de Dev Vyctor — ainda que com atribuição. Também é proibido remover a autoria ou os avisos de titularidade gravados no código-fonte e usar a obra, o código ou a interface como material de treinamento ou referência de clonagem para IA sem autorização.
- **Avisos dentro do código:** cada arquivo próprio (`index.html`, `css/styles.css`, `js/*.js`, servidores locais, `.bat` e arquivos de configuração) traz no cabeçalho a autoria, a titularidade de Dev Vyctor e a proibição de cópia, plágio e clonagem. Esses avisos valem pelo simples acesso ou uso, independentemente de a pessoa baixar o `LICENSE`.

Para autorizações e contato, procure **Dev Vyctor** pelos canais oficiais do projeto.

### Termos de busca (Português)

O Plenária Meta foi feito para quem procura, no Brasil e em português:

**Remoção de metadados em geral**
- remover metadados de foto
- remover metadados de imagem
- remover metadados de vídeo e remover metadados de vídeos
- removedor de metadados online, grátis e local
- limpar metadados de fotos e vídeos
- apagar metadados de fotos e vídeos
- tirar metadados de foto e vídeo sem upload
- remover metadados sem enviar arquivo para a nuvem
- limpar metadados offline no navegador
- removedor de metadados que não envia arquivos para a internet
- limpar rastros de câmera e celular em fotos e vídeos

**Localização e dados pessoais**
- apagar GPS de imagem, apagar GPS de foto e remover localização de foto
- remover dados de localização de vídeo e apagar GPS de vídeo
- remover data e hora de foto
- remover aparelho, modelo da câmera e fabricante da foto
- remover dados pessoais e informações ocultas de imagens e vídeos
- limpar foto para vender celular
- apagar rastros de câmera antes de postar
- como tirar data, aparelho e localização de fotos e vídeos

**Metadados técnicos**
- remover EXIF de JPG, remover EXIF de imagem e tirar EXIF online sem upload
- remover XMP, IPTC, ICC, JUMBF, C2PA e c2pa de imagens e vídeos
- remover C2PA e remover JUMBF de fotos e vídeos
- remover perfil de cor ICC e miniaturas EXIF
- remover comentários e textos ocultos de imagens
- remover metadados de vídeo sem recodificar
- remover capítulos, tags de título, artista, software e localização de vídeo
- remover SEI de codificador, x264, x265, compressor e vendor de vídeo
- remover marcador técnico AAC e caixas udta/meta/uuid
- limpar metadados mantendo o mesmo formato e qualidade

**Formatos**
- limpar metadados de PNG, APNG, WebP e GIF
- remover metadados de MP4, M4V, MOV, WebM e MKV
- remover EXIF de JPEG girando a orientação sem perda
- limpar foto JPEG, PNG, WebP e GIF no navegador
- limpar vídeo MP4, M4V, MOV, WebM e MKV no navegador

**Privacidade e uso**
- ferramenta de privacidade para fotos e vídeos
- proteger dados pessoais em fotos e vídeos
- remover localização antes de compartilhar foto
- limpar metadados antes de publicar nas redes sociais
- LGPD e privacidade de imagens e vídeos
- ferramenta local, offline, sem upload e sem instalação
- alternativa online ao ExifTool para limpar metadados no navegador
- editor e limpador de metadados de mídia no navegador

---

## English

### Overview

**Plenária Meta** is a static website that runs entirely in your browser. Files you add are read from your folder, cleaned in the device's memory, and returned as downloads. There is no account, login, upload, tracking cookie, or analytics.

- **100% local and offline:** no file leaves the device; the site works without sending anything to the cloud.
- **Free and no installation:** open the site in your browser and start using it; no account is required.
- **No quality loss:** JPEG images with EXIF orientation are rotated without re-encoding; videos are remuxed with stream copy.
- **Brazilian and international:** interface and documentation in Brazilian Portuguese and English. The language selector sits in the header, between the brand and the menu (globe + PT-BR/EN-USA label; PT-BR default), and switching is immediate, with no page reload.

### What it does

- **Images (JPG, PNG/APNG, WebP, GIF):** removes EXIF (device, date, GPS), XMP, IPTC, JUMBF/C2PA, ICC profile, comments, thumbnails, text chunks, unknown chunks, and appended data after the end of the file. For JPEG with EXIF orientation, rotation is applied to the pixels with jpegtran, **without re-encoding**. For WebP with EXIF orientation other than 1, the image is rotated and re-encoded as WebP (quality 95%) to keep the format and position.
- **Videos (MP4, M4V, MOV, WebM, MKV):** removes global and track tags (title, artist, location, dates, software), chapters, XMP, JUMBF/C2PA and other `uuid` boxes, `udta/meta` boxes, encoder SEI (x264/x265), compressor name, vendor ID, and AAC technical marker. Remuxing uses **stream copy**, without re-encoding video or audio. The first video and first audio streams are kept; extra tracks, subtitles, and chapters are removed.
- **Same format and filename of your choice:** every file leaves in the same format it was sent in (MP4 → MP4, M4V → M4V, MOV → MOV, WebM → WebM, MKV → MKV, JPEG → JPEG, PNG/APNG → PNG/APNG, WebP → WebP, GIF → GIF). By default, files are named `Plenária Meta 1.ext`, `Plenária Meta 2.ext`… in processing order (session counter; it does not restart when the queue is cleared). With *Cell phone filename* enabled, output is named `IMG_YYYYMMDD_HHMMSS.ext` (images) or `VID_YYYYMMDD_HHMMSS.ext` (videos) — filename only, with no fabricated EXIF. Plenária Meta does **not** create fake EXIF, GPS, date, or device data.
- **Downloads:** each file is downloaded individually with the *Download* button, directly in its original format — no `.zip` package.
- **Before-and-after inspection:** the queue shows the real format detected from the file signature, the size, and the metadata found (EXIF/GPS, XMP, IPTC/Photoshop, ICC, JUMBF/C2PA, comments, video tags, etc.).

### Formats and limits

| Type | Accepted formats | Limit per file | Output |
| --- | --- | --- | --- |
| Images | JPG/JPEG, PNG/APNG, WebP, GIF | 100 MB | same format sent (rotated WebP stays WebP) |
| Videos | MP4, M4V, MOV, WebM, MKV | 500 MB | same format sent (MP4, M4V, MOV, WebM, or MKV) |

The format is detected by the **actual file signature**, not by the extension.

**Not supported in this version:** HEIC/HEIF, AVIF, SVG, TIFF, BMP, 3GP, AVI, WMV, FLV, and MPEG. These files are rejected with a warning and are not processed.

**What is not removed:** visible or invisible watermarks, steganography, and any information encoded in pixels or audio. Removing the ICC profile can change colors in programs that use profiles outside sRGB. Metadata cleaning does not guarantee anonymity and does not change copyright.

### Cleaning options

- **Fix EXIF orientation** (checked by default) — applies rotation to the pixels before removing EXIF (lossless JPEG via jpegtran; rotated WebP is re-encoded as WebP, quality 95%). If unchecked, the photo may appear rotated in some viewers.
- **Cell phone filename** (unchecked by default) — renames output to `IMG_YYYYMMDD_HHMMSS.ext` or `VID_YYYYMMDD_HHMMSS.ext`; when unchecked, output uses `Plenária Meta 1.ext`, `Plenária Meta 2.ext`… in order.

### Proof of operation (ExifTool before and after)

Real tests with image and video samples containing EXIF, GPS, XMP, IPTC, comments, JUMBF/C2PA, and container tags. Each file was processed by **Plenária Meta** and checked with **ExifTool 13.71**. The complete raw before/after logs are in [Prova de funcionamento (ExifTool antes e depois)](#prova-de-funcionamento-exiftool-antes-e-depois) above; the tool output is language-neutral. Summary:

| Format | Before | After | Dimensions/duration | ExifTool after |
| --- | --- | --- | --- | --- |
| JPG | 13,185 bytes | 14,200 bytes | 320×240 → 240×320 (rotated) | empty |
| PNG | 5,669 bytes | 5,070 bytes | 200×150 preserved | empty |
| APNG | 1,400 bytes | 1,195 bytes | 64×48, 2 frames preserved | empty |
| WebP | 2,076 bytes | 1,622 bytes | 96×64 preserved | empty |
| GIF | 7,732 bytes | 7,584 bytes | 160×120, 2 frames, 0.40 s preserved | empty |
| MP4 | 223,361 bytes | 222,353 bytes | 320×240, 2.00 s preserved | only zeroed `ModifyDate` |
| M4V | 223,361 bytes | 222,353 bytes | 320×240, 2.00 s preserved | only zeroed `ModifyDate` |
| MOV | 223,340 bytes | 222,469 bytes | 320×240, 2.00 s preserved | only zeroed `ModifyDate` |
| WebM | 73,740 bytes | 73,541 bytes | 320×240, 2.01 s preserved | empty |
| MKV | 221,835 bytes | 221,050 bytes | 320×240, 2.02 s preserved | empty |

### How to use

#### 1. Open the site

**In your browser (easiest):** go to https://joaodev-sytem.github.io/PlenariaMeta/ — nothing to download or install. The site is served by GitHub Pages directly from `main`.

**Locally:** Plenária Meta must be served over HTTP — **do not open `index.html` directly from disk** (`file://`), because the browser blocks modules, fonts, and the video engine in that mode. If you open it by mistake, the site shows a notice explaining what to do.

**On Windows (recommended for local use):** double-click **`Iniciar-Plenaria-Meta.bat`**. The shortcut:

1. checks whether Python or Node is installed;
2. starts a local server on port `4273` (if busy, tries `4274`, `4275`… until one is free), serving only the project folder;
3. opens the browser at the correct address (`http://localhost:4273` or whichever free port was chosen).

To stop it, close the black server window (or press `Ctrl+C` in it).

**From the command line (any system):**

```bash
# with Python 3
python -m http.server 4273 --bind 127.0.0.1

# or with Node.js
npx --yes http-server . -p 4273 -a 127.0.0.1 -c-1
```

Then open `http://localhost:4273` in your browser (or use `python servidor-local.py` / `node servidor-local.mjs`, which pick a free port and open the browser automatically).

**Static hosting:** since the project is only HTML, CSS, JS, and static files (no build), it can also be hosted on any static site service (GitHub Pages, Cloudflare Pages, Netlify, etc.) keeping the folder structure.

#### 2. Clean files

1. **Add files:** drag photos or videos into the vault area, click *Escolher arquivos* (choose files), or paste with `Ctrl` + `V`.
2. **Check the inspection:** each item shows the real format, size, and metadata found. Unsupported formats appear as *Ignorado* (ignored), with the reason.
3. **Check the options:** *Corrigir orientação EXIF* (fix EXIF orientation) and *Nome de arquivo de celular* (cell phone filename) — see [Cleaning options](#cleaning-options).
4. **Click *Limpar tudo* (clean all):** files are processed one by one and leave in the same format sent. Each item's *Download* button releases the sealed file individually, with no `.zip` package.

#### 3. Contact

In the bottom-right corner there is a floating chat button. Clicking (or tapping) it shows **WhatsApp** — +55 81 7330-0288, opens `https://wa.me/558173300288` in a new tab —, **E-mail** (`mailto:adjobs.suporte@gmail.com`), and **YouTube** — `@ocauapablo`, opens `https://www.youtube.com/@ocauapablo` in a new tab. The button closes on a second click, with `Esc`, or by clicking outside. Contact only opens your chosen app or site when you click; the site itself still sends nothing.

#### 4. Browser requirements

Current Chrome, Edge, Firefox, or Safari with JavaScript, ES modules, and WebAssembly enabled. The first video in a session loads the local video engine (WebAssembly, about 35 MB) from the site itself, so it takes a little longer the first time and is fast afterwards. Everything works offline once the page has loaded.

> **Tip:** always keep a copy of the original files and check the result before sharing.

### Project structure

```text
Plenaria-Meta/
├─ index.html                    Single-page site (includes Terms, Privacy, Credits, and Help)
├─ css/styles.css                Styles (art-déco "vault/plenary" design, local fonts)
├─ js/
│  ├─ app.js                     UI: queue, options, processing, downloads, and modals
│  ├─ sniff.js                   Format detection from the file signature
│  ├─ images.js                  JPEG, PNG/APNG, WebP, and GIF cleaning and analysis
│  ├─ video.js                   Local video engine + MP4/MOV/WebM/MKV analysis/post-processing
│  ├─ crc32.js                   Own CRC-32 implementation (WebM/MKV post-processing)
│  ├─ i18n.js                    Language selector (PT-BR/EN-USA) and runtime translation
│  └─ i18n-data.js               Texts, attributes, and messages translated to English
├─ assets/fonts/                 Local fonts (Fraunces, Manrope, DM Mono) + OFL licenses
├─ vendor/
│  ├─ ffmpeg/                    FFmpeg.wasm 0.13.0 (local video engine) + licenses
│  └─ jpegtran/                  @chimok/jpegtran-js 0.9.1 (lossless JPEG rotation) + license
├─ Iniciar-Plenaria-Meta.bat       Windows shortcut: picks Python or Node and opens the site
├─ servidor-local.py             Local server in Python 3 (no dependencies, 127.0.0.1 only, port 4273+)
├─ servidor-local.mjs            Local server in Node.js (no dependencies, 127.0.0.1 only, port 4273+)
├─ robots.txt                    Search engine directives + sitemap URL
├─ sitemap.xml                   Site map for search engine indexing
├─ LICENSE                       Plenária Meta License 1.0 — Use Allowed; Copying, Plagiarism, and Cloning Prohibited
├─ README.md                     This file (Português and English)
├─ .nojekyll                     Prevents Jekyll processing on GitHub Pages
├─ .gitattributes                Keeps CRLF in the .bat and marks binaries (wasm/woff2)
└─ .gitignore                    Ignores local files (tests, drafts, reports)
```

No dependencies or build step are required: every needed file is already in the project.

### Privacy

- **Zero collection:** no sign-up, first-party cookies, analytics, pixels, or ads.
- **Zero upload:** files never leave your device. The video engine, jpegtran, and fonts are loaded from the site itself, not from external CDNs.
- **No storage:** the queue and options live only in the tab's memory and disappear when you reload or close it.
- If the site is published on static hosting, the provider may log technical access data (IP, browser, time) on its own; Plenária Meta does not receive or use those logs.

The full text is in the Privacy Policy inside the site (footer → *Privacidade*).

### Terms of use (summary)

Plenária Meta is provided **"as is"**, and use is **at your own risk**. The author is not responsible for losses, damages, media corruption, or color changes. You are responsible for the files you process and for how you use them, and you must not use the tool for illegal acts, fraud, or infringement of third-party rights.

The full text is in the Terms of Use inside the site (footer → *Termos de Uso*).

### Third-party credits and licenses

Plenária Meta is a work by **Dev Vyctor**. The components below are third-party works, remain under their own licenses, and are credited on the site (footer → *Créditos e licenças*) and in the original files:

| Component | Use | License | Credits |
| --- | --- | --- | --- |
| `@ffmpeg/ffmpeg` 0.13.0 | Loader and worker for the local video engine | MIT | © 2019 Jerome Wu and contributors — `vendor/ffmpeg/LICENSE-ffmpeg.txt` |
| `@ffmpeg/core` 0.13.0 | FFmpeg compiled to WebAssembly (single-thread) | GPL-2.0-or-later | © FFmpeg team and contributors — `vendor/ffmpeg/GPL-2.0.txt` and `vendor/ffmpeg/LICENSE-ffmpeg-core.txt` |
| `@chimok/jpegtran-js` 0.9.1 | Lossless JPEG rotation/flipping | MIT + IJG (libjpeg) | © SpotlightOn and contributors; © Independent JPEG Group — `vendor/jpegtran/LICENSE` |
| Fraunces | Typography | SIL OFL 1.1 | © 2018 The Fraunces Project Authors — `assets/fonts/OFL-Fraunces.txt` |
| Manrope | Typography | SIL OFL 1.1 | © 2018 The Manrope Project Authors — `assets/fonts/OFL-Manrope.txt` |
| DM Mono | Typography | SIL OFL 1.1 | © 2020 The DM Mono Project Authors — `assets/fonts/OFL-DMMono.txt` |

Plenária Meta uses FFmpeg as a separate tool executed locally by the browser; it is not derived from FFmpeg and is not endorsed by the FFmpeg team. If you redistribute the project with these components, keep the corresponding notices and licenses.

### Project license

The project's own code, design, texts, visual identity, and documentation are under the **Plenária Meta License 1.0 — Use Allowed; Copying, Plagiarism, and Cloning Prohibited** ([`LICENSE`](LICENSE)):

- **Allowed:** use Plenária Meta to process your own or authorized files and keep a copy for personal use.
- **Prohibited:** copying, reproducing, **plagiarizing, cloning**, modifying, redistributing, publishing, selling, or creating derivative works without prior, express, written authorization from Dev Vyctor — even with attribution. Removing authorship or ownership notices from the source code and using the work, code, or interface as training material or a cloning reference for AI without authorization are also prohibited.
- **Notices inside the code:** every original file (`index.html`, `css/styles.css`, `js/*.js`, local servers, `.bat`, and configuration files) carries a header with Dev Vyctor's authorship, ownership, and the prohibition of copying, plagiarism, and cloning. These notices apply by merely accessing or using the project, whether or not the person downloads the `LICENSE`.

For authorization and contact, reach **Dev Vyctor** through the project's official channels.

### Search terms (English)

Plenária Meta is built for people searching worldwide, in English:

**General metadata removal**
- remove metadata from photo
- remove metadata from image
- remove metadata from video and remove metadata from videos
- photo metadata remover and video metadata remover
- metadata cleaner and metadata scrubber
- strip metadata from photos and videos
- delete metadata from photos and videos
- remove metadata online without upload
- offline metadata remover in the browser
- local-only metadata removal tool
- in-browser metadata cleanup, no upload, no install
- client-side photo and video metadata remover

**Location and personal data**
- remove GPS from photo, remove GPS location from photo and remove GPS from image
- remove location data from video and delete GPS from video
- remove date and time from photo
- remove camera make, model, and device information
- remove hidden personal data from images and videos
- clean photos before selling your phone
- wipe camera traces before posting online
- how to remove date, device, and location from photos and videos
- privacy tool for photos and videos
- protect personal data in photos and videos
- remove location before sharing photos
- clean metadata before posting on social media
- GDPR, LGPD, and image/video privacy
- share photos safely without metadata
- privacy-friendly alternative to online metadata removers

**Technical metadata**
- remove EXIF from JPG, remove EXIF from image, and strip EXIF online without upload
- remove XMP, IPTC, ICC profile, JUMBF, and C2PA
- remove ICC color profile and EXIF thumbnails
- remove comments and hidden text from images
- remove metadata from video without re-encoding
- remove title, artist, software, and location tags from video
- remove encoder SEI, x264, x265, compressor name, and vendor ID
- remove AAC technical marker and udta/meta/uuid boxes
- lossless metadata removal keeping quality
- lossless JPEG rotation and EXIF orientation fix

**Formats**
- remove metadata from PNG, APNG, WebP, and GIF
- remove metadata from MP4, M4V, MOV, WebM, and MKV
- clean JPEG, PNG, WebP, and GIF in the browser
- clean MP4, M4V, MOV, WebM, and MKV in the browser
- strip EXIF from photos, strip tags from videos

**Privacy and usage**
- GPS metadata remover
- EXIF remover
- C2PA remover and JUMBF remover
- photo and video metadata cleaner
- safe photo sharing tool
- local-first privacy tool for media files
- online alternative to ExifTool for browser metadata cleanup
- browser-based media metadata editor and cleaner

---

© 2026 Plenária Meta · Autoria e titularidade: **Dev Vyctor** · Uso permitido; cópia, plágio e clonagem proibidos.
