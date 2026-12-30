# Plenária Meta

**Removedor local de metadados** para fotos e vídeos: limpa **EXIF, GPS, XMP, IPTC, C2PA/JUMBF, ICC e tags de vídeos e fotos** direto no navegador, sem upload e sem perder qualidade.

> **Autoria e titularidade: Dev Vyctor** · © 2026 Plenária Meta · Todos os direitos reservados.
> Uso permitido; **cópia, plágio e clonagem proibidos**. Leia o arquivo [`LICENSE`](LICENSE) — os termos valem pelo simples acesso ou uso, mesmo sem baixá-lo.

O Plenária Meta é um site estático que roda inteiro no seu navegador. Os arquivos que você adiciona são lidos da sua pasta, limpos na memória do dispositivo e devolvidos como download. Não há conta, login, upload, cookies de rastreamento ou analytics.

---

## O que ele faz

- **Imagens (JPG, PNG/APNG, WebP, GIF):** remove EXIF (aparelho, data, GPS), XMP, IPTC, JUMBF/C2PA, perfil ICC, comentários, miniaturas, textos, chunks desconhecidos e dados anexados após o fim do arquivo. Em JPEG com orientação EXIF, a rotação é aplicada nos pixels com jpegtran, **sem recodificar**. Em WebP com orientação EXIF diferente de 1, a imagem é girada e regravada em WebP (qualidade 95%) para manter o formato e a posição.
- **Vídeos (MP4, M4V, MOV, WebM, MKV):** remove tags globais e de faixa (título, artista, localização, datas, software), capítulos, XMP, JUMBF/C2PA e outras caixas `uuid`, caixas `udta/meta`, SEI de codificador (x264/x265), nome do compressor, identificador de fornecedor (vendor) e marcador técnico AAC. O remux é feito com **cópia de fluxo**, sem recodificar vídeo nem áudio. Ficam o primeiro vídeo e o primeiro áudio; faixas extras, legendas e capítulos saem.
- **Mesmo formato e nome à escolha:** cada arquivo sai no mesmo formato enviado (MP4 → MP4, M4V → M4V, MOV → MOV, WebM → WebM, MKV → MKV, JPEG → JPEG, PNG/APNG → PNG/APNG, WebP → WebP, GIF → GIF). Por padrão recebe o nome `Plenária Meta 1.ext`, `Plenária Meta 2.ext`… em ordem de processamento (contador da sessão, não reinicia ao limpar a fila). Com a opção *Nome de arquivo de celular* marcada, recebe `IMG_AAAAMMDD_HHMMSS.ext` (imagens) ou `VID_AAAAMMDD_HHMMSS.ext` (vídeos) — só o nome, sem inventar EXIF. O Plenária Meta **não** fabrica EXIF, GPS, data ou aparelho falsos.
- **Downloads:** cada arquivo é baixado individualmente pelo botão *Download*, direto no formato original — sem pacote `.zip`.

## Formatos e limites

| Tipo | Formatos aceitos | Limite por arquivo | Saída |
| --- | --- | --- | --- |
| Imagens | JPG/JPEG, PNG/APNG, WebP, GIF | 100 MB | mesmo formato enviado (WebP girado continua WebP) |
| Vídeos | MP4, M4V, MOV, WebM, MKV | 500 MB | mesmo formato enviado (MP4, M4V, MOV, WebM ou MKV) |

O formato é reconhecido pela **assinatura real do arquivo**, não pela extensão.

**Não suportados nesta versão:** HEIC/HEIF, AVIF, SVG, TIFF, BMP, 3GP, AVI, WMV, FLV e MPEG. Esses arquivos são recusados com aviso e não são processados.

**O que não é removido:** marcas-d'água visíveis ou invisíveis, esteganografia e qualquer informação codificada nos pixels ou no áudio. A retirada do perfil ICC pode alterar a cor em programas que usam perfis fora do sRGB. A limpeza de metadados não garante anonimato nem altera direitos autorais.

---

## Prova de funcionamento (ExifTool antes e depois)

Teste real com amostras de imagem e vídeo que contêm EXIF, GPS, XMP, IPTC, comentários, JUMBF/C2PA e tags de contêiner. Cada arquivo foi processado pelo **Plenária Meta** e a saída foi conferida com **ExifTool 13.71**. Comando usado para mostrar os grupos e nomes dos metadados (`-q` omite avisos; saída vazia = nenhum metadado nos campos consultados):

```bash
exiftool -a -G1 -s -q -Make -Model -Orientation -Software -ModifyDate \
  -GPS:All -Creator -Author -Comment -JUMBF:All -JSON:All \
  -Title -Artist -Encoder -LocationInformation -CompressorName \
  -VendorID -SoftwareVersion -MuxingApp -WritingApp arquivo
```

> Em MP4/M4V/MOV, `ModifyDate 0000:00:00 00:00:00` é o campo estrutural zerado do contêiner, não uma data pessoal. As tags técnicas de dimensão, codec e duração continuam no arquivo; o que sai são os metadados pessoais e de ferramenta.

### JPG (JPEG)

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

### PNG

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

### APNG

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

### WebP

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

### GIF

**Antes:**
```text
[File]          Comment                         : Comentario secreto do GIF
```

**Depois:**
```text
(vazio — nenhum metadado)
```

Tamanho: 7.732 → 7.584 bytes. Dimensões, quadros e duração preservados: 160×120, 2 quadros, 0,40 s. O GIF de teste também tinha blocos XMP e C2PA; o ExifTool lista o comentário, e a remoção dos demais blocos é conferida pela inspeção de bytes dos testes do projeto.

### MP4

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

### M4V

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

### MOV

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

### WebM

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

### MKV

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

### Resumo dos testes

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

---

## Termos de busca

O Plenária Meta foi feito para quem procura:

- **remover metadados de foto**
- **remover metadados de vídeo** e **remover metadados de vídeos**
- **apagar GPS de imagem**, **apagar GPS de foto** e **remover localização de foto**
- **remover dados de localização de vídeo** e **apagar GPS de vídeo**
- **remover EXIF de JPG**, **remover EXIF de imagem** e **tirar EXIF online sem upload**
- **remover XMP, IPTC, ICC, JUMBF e C2PA** de imagens e vídeos
- **limpar metadados de PNG, APNG, WebP e GIF**
- **remover metadados de MP4, M4V, MOV, WebM e MKV**
- **remover metadados de vídeo sem recodificar**
- **limpar foto para vender celular** ou **apagar rastros de câmera antes de postar**
- **removedor de metadados local, offline e sem enviar arquivo para a nuvem**
- **como tirar data, aparelho e localização de fotos e vídeos**

---

## Como usar

### 1. Abrir o site

O Plenária Meta precisa ser servido por HTTP — **não abra o `index.html` direto pelo disco** (`file://`), porque o navegador bloqueia módulos, fontes e o motor de vídeo nesse modo. Se você abrir por engano, o site mostra um aviso explicando o que fazer.

**No Windows (recomendado):** dê dois cliques em **`Iniciar-Plenaria-Meta.bat`**. O atalho:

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

### 2. Limpar arquivos

1. **Adicione arquivos:** arraste fotos ou vídeos para a área do cofre, clique em *Escolher arquivos* ou cole com `Ctrl` + `V`.
2. **Confira a inspeção:** cada item mostra o formato real, o tamanho e os metadados encontrados. Formatos não suportados aparecem como *Ignorado*, com o motivo.
3. **Confira as opções:**
   - *Corrigir orientação EXIF* (marcada por padrão) — aplica a rotação nos pixels antes de remover o EXIF (JPEG sem perda via jpegtran; WebP girado é regravado em WebP, qualidade 95%).
   - *Nome de arquivo de celular* (desmarcada por padrão) — renomeia a saída para `IMG_AAAAMMDD_HHMMSS.ext` ou `VID_AAAAMMDD_HHMMSS.ext`; desmarcada, a saída usa `Plenária Meta 1.ext`, `Plenária Meta 2.ext`… em ordem.
4. **Clique em *Limpar tudo*:** os arquivos são processados um por um e saem no mesmo formato enviado. O botão *Download* de cada item libera o arquivo selado individualmente, sem pacote `.zip`.

### 3. Contato

No canto inferior direito há um botão flutuante de chat. Ao clicar (ou tocar), sobem as opções **WhatsApp** — +55 81 7330-0288, abre `https://wa.me/558173300288` em nova aba —, **E-mail** (`mailto:adjobs.suporte@gmail.com`) e **YouTube** — `@ocauapablo`, abre `https://www.youtube.com/@ocauapablo` em nova aba. O botão fecha com outro clique, com `Esc` ou clicando fora. O contato só abre o aplicativo ou site de sua escolha quando você clica; o site continua sem enviar nada sozinho.

### 4. Requisitos do navegador

Chrome, Edge, Firefox ou Safari atuais, com JavaScript, módulos ES e WebAssembly habilitados. O primeiro vídeo da sessão carrega o motor local de vídeo (WebAssembly, cerca de 35 MB) do próprio site; por isso demora um pouco mais e depois fica rápido. Tudo funciona offline depois de a página estar carregada.

> **Dica:** mantenha sempre uma cópia dos arquivos originais e confira o resultado antes de compartilhar.

---

## Estrutura do projeto

```text
Plenaria-Meta/
├─ index.html                    Página única do site (inclui Termos, Privacidade, Créditos e Ajuda)
├─ css/styles.css                Estilos (design art-déco "cofre/plenária", fontes locais)
├─ js/
│  ├─ app.js                     Interface: fila, opções, processamento, downloads e modais
│  ├─ sniff.js                   Reconhecimento de formato pela assinatura do arquivo
│  ├─ images.js                  Limpeza e análise de JPEG, PNG/APNG, WebP e GIF
│  ├─ video.js                   Motor local de vídeo + análise/pós-processamento MP4/MOV/WebM/MKV
│  └─ crc32.js                   Cálculo de CRC-32 próprio (pós-processamento WebM/MKV)
├─ assets/fonts/                 Fontes locais (Fraunces, Manrope, DM Mono) + licenças OFL
├─ vendor/
│  ├─ ffmpeg/                    FFmpeg.wasm 0.13.0 (motor local de vídeo) + licenças
│  └─ jpegtran/                  @chimok/jpegtran-js 0.9.1 (rotação JPEG sem perda) + licença
├─ Iniciar-Plenaria-Meta.bat       Atalho para Windows: escolhe Python ou Node e abre o site
├─ servidor-local.py             Servidor local em Python 3 (sem dependências, só 127.0.0.1, porta 4273+)
├─ servidor-local.mjs            Servidor local em Node.js (sem dependências, só 127.0.0.1, porta 4273+)
├─ LICENSE                       Licença Plenária Meta 1.0 — Uso Permitido; Cópia, Plágio e Clonagem Proibidos
├─ README.md                     Este arquivo
├─ .nojekyll                     Evita processamento Jekyll no GitHub Pages
├─ .gitattributes                Mantém CRLF no .bat e marca binários (wasm/woff2)
└─ .gitignore                    Ignora arquivos locais (testes, rascunhos, relatórios)
```

Não é necessário instalar dependências nem rodar build: todos os arquivos necessários já estão no projeto.

---

## Privacidade

- **Zero coleta:** sem cadastro, cookies próprios, analytics, pixels ou anúncios.
- **Zero upload:** os arquivos nunca saem do seu dispositivo. O motor de vídeo, o jpegtran e as fontes são carregados do próprio site, não de CDNs externas.
- **Sem armazenamento:** a fila e as opções vivem só na memória da aba e desaparecem ao recarregar ou fechar.
- Se o site for publicado em uma hospedagem estática, o provedor pode registrar dados técnicos de acesso (IP, navegador, horário) por conta própria; o Plenária Meta não recebe nem usa esses registros.

A íntegra está na Política de Privacidade, dentro do próprio site (rodapé → *Privacidade*).

## Termos de uso (resumo)

O Plenária Meta é fornecido **"no estado em que se encontra"**, e o uso é **por sua conta e risco**. O autor não responde por perdas, danos, corrupção de mídia ou alteração de cores. Você é responsável pelos arquivos que processa e pelo uso que faz deles, e não deve usá-lo para ilícitos, fraude ou violação de direitos de terceiros.

A íntegra está nos Termos de Uso, dentro do próprio site (rodapé → *Termos de Uso*).

## Créditos e licenças de terceiros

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

## Licença do projeto

O código próprio, o design, os textos, a identidade visual e a documentação do Plenária Meta estão sob a **Licença Plenária Meta 1.0 — Uso Permitido; Cópia, Plágio e Clonagem Proibidos** (arquivo [`LICENSE`](LICENSE)):

- **Permitido:** usar o Plenária Meta para processar arquivos próprios ou autorizados e manter uma cópia para uso pessoal.
- **Proibido:** copiar, reproduzir, **plagiar, clonar**, modificar, redistribuir, publicar, vender ou criar obras derivadas sem autorização prévia, expressa e por escrito de Dev Vyctor — ainda que com atribuição. Também é proibido remover a autoria ou os avisos de titularidade gravados no código-fonte e usar a obra, o código ou a interface como material de treinamento ou referência de clonagem para IA sem autorização.
- **Avisos dentro do código:** cada arquivo próprio (`index.html`, `css/styles.css`, `js/*.js`, servidores locais, `.bat` e arquivos de configuração) traz no cabeçalho a autoria, a titularidade de Dev Vyctor e a proibição de cópia, plágio e clonagem. Esses avisos valem pelo simples acesso ou uso, independentemente de a pessoa baixar o `LICENSE`.

Para autorizações e contato, procure **Dev Vyctor** pelos canais oficiais do projeto.

---

© 2026 Plenária Meta · Autoria e titularidade: **Dev Vyctor** · Uso permitido; cópia, plágio e clonagem proibidos.
