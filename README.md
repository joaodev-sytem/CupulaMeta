# Cúpula Meta

**Removedor local de metadados para fotos e vídeos.**
Tire EXIF, GPS, datas, tags e rastros de câmera sem enviar nada para a nuvem.

> **Autoria e titularidade: Dev Vyctor** · © 2026 Cúpula Meta · Todos os direitos reservados.
> Uso permitido; **cópia, plágio e clonagem proibidos**. Leia o arquivo [`LICENSE`](LICENSE) — os termos valem pelo simples acesso ou uso, mesmo sem baixá-lo.

O Cúpula Meta é um site estático que roda inteiro no seu navegador. Os arquivos que você adiciona são lidos da sua pasta, limpos na memória do dispositivo e devolvidos como download. Não há conta, login, upload, cookies de rastreamento ou analytics.

---

## O que ele faz

- **Imagens (JPG, PNG/APNG, WebP, GIF):** remove EXIF (aparelho, data, GPS), XMP, IPTC, JUMBF/C2PA, perfil ICC, comentários, miniaturas, textos, chunks desconhecidos e dados anexados após o fim do arquivo. Em JPEG com orientação EXIF, a rotação é aplicada nos pixels com jpegtran, **sem recodificar**. Em WebP com orientação EXIF diferente de 1, a imagem é girada e regravada em WebP (qualidade 95%) para manter o formato e a posição.
- **Vídeos (MP4, M4V, MOV, WebM, MKV):** remove tags globais e de faixa (título, artista, localização, datas, software), capítulos, XMP, JUMBF/C2PA e outras caixas `uuid`, caixas `udta/meta`, SEI de codificador (x264/x265), nome do compressor, identificador de fornecedor (vendor) e marcador técnico AAC. O remux é feito com **cópia de fluxo**, sem recodificar vídeo nem áudio. Ficam o primeiro vídeo e o primeiro áudio; faixas extras, legendas e capítulos saem.
- **Mesmo formato e nome à escolha:** cada arquivo sai no mesmo formato enviado (MP4 → MP4, M4V → M4V, MOV → MOV, WebM → WebM, MKV → MKV, JPEG → JPEG, PNG/APNG → PNG/APNG, WebP → WebP, GIF → GIF). Por padrão recebe o nome `Cúpula Meta 1.ext`, `Cúpula Meta 2.ext`… em ordem de processamento (contador da sessão, não reinicia ao limpar a fila). Com a opção *Nome de arquivo de celular* marcada, recebe `IMG_AAAAMMDD_HHMMSS.ext` (imagens) ou `VID_AAAAMMDD_HHMMSS.ext` (vídeos) — só o nome, sem inventar EXIF. O Cúpula Meta **não** fabrica EXIF, GPS, data ou aparelho falsos.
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

## Como usar

### 1. Abrir o site

O Cúpula Meta precisa ser servido por HTTP — **não abra o `index.html` direto pelo disco** (`file://`), porque o navegador bloqueia módulos, fontes e o motor de vídeo nesse modo. Se você abrir por engano, o site mostra um aviso explicando o que fazer.

**No Windows (recomendado):** dê dois cliques em **`Iniciar-Cupula-Meta.bat`**. O atalho:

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
   - *Nome de arquivo de celular* (desmarcada por padrão) — renomeia a saída para `IMG_AAAAMMDD_HHMMSS.ext` ou `VID_AAAAMMDD_HHMMSS.ext`; desmarcada, a saída usa `Cúpula Meta 1.ext`, `Cúpula Meta 2.ext`… em ordem.
4. **Clique em *Limpar tudo*:** os arquivos são processados um por um e saem no mesmo formato enviado. O botão *Download* de cada item libera o arquivo selado individualmente, sem pacote `.zip`.

### 3. Contato

No canto inferior direito há um botão flutuante de chat. Ao clicar (ou tocar), sobem as opções **WhatsApp** — (81) 99802-9204, abre `https://wa.me/5581998029204` em nova aba — e **E-mail** (`mailto:adjobs.suporte@gmail.com`). O botão fecha com outro clique, com `Esc` ou clicando fora. O contato só abre o aplicativo de sua escolha quando você clica; o site continua sem enviar nada sozinho.

### 4. Requisitos do navegador

Chrome, Edge, Firefox ou Safari atuais, com JavaScript, módulos ES e WebAssembly habilitados. O primeiro vídeo da sessão carrega o motor local de vídeo (WebAssembly, cerca de 35 MB) do próprio site; por isso demora um pouco mais e depois fica rápido. Tudo funciona offline depois de a página estar carregada.

> **Dica:** mantenha sempre uma cópia dos arquivos originais e confira o resultado antes de compartilhar.

---

## Estrutura do projeto

```text
Cupula-Meta/
├─ index.html                    Página única do site (inclui Termos, Privacidade, Créditos e Ajuda)
├─ css/styles.css                Estilos (design art-déco "cofre/cúpula", fontes locais)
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
├─ Iniciar-Cupula-Meta.bat       Atalho para Windows: escolhe Python ou Node e abre o site
├─ servidor-local.py             Servidor local em Python 3 (sem dependências, só 127.0.0.1, porta 4273+)
├─ servidor-local.mjs            Servidor local em Node.js (sem dependências, só 127.0.0.1, porta 4273+)
├─ LICENSE                       Licença Cúpula Meta 1.0 — Uso Permitido; Cópia, Plágio e Clonagem Proibidos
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
- Se o site for publicado em uma hospedagem estática, o provedor pode registrar dados técnicos de acesso (IP, navegador, horário) por conta própria; o Cúpula Meta não recebe nem usa esses registros.

A íntegra está na Política de Privacidade, dentro do próprio site (rodapé → *Privacidade*).

## Termos de uso (resumo)

O Cúpula Meta é fornecido **"no estado em que se encontra"**, e o uso é **por sua conta e risco**. O autor não responde por perdas, danos, corrupção de mídia ou alteração de cores. Você é responsável pelos arquivos que processa e pelo uso que faz deles, e não deve usá-lo para ilícitos, fraude ou violação de direitos de terceiros.

A íntegra está nos Termos de Uso, dentro do próprio site (rodapé → *Termos de Uso*).

## Créditos e licenças de terceiros

O Cúpula Meta é uma obra de **Dev Vyctor**. Os componentes abaixo são de terceiros, permanecem sob suas próprias licenças e são creditados no site (rodapé → *Créditos e licenças*) e nos arquivos originais:

| Componente | Uso | Licença | Créditos |
| --- | --- | --- | --- |
| `@ffmpeg/ffmpeg` 0.13.0 | Carregador e worker do motor local de vídeo | MIT | © 2019 Jerome Wu e contribuidores — `vendor/ffmpeg/LICENSE-ffmpeg.txt` |
| `@ffmpeg/core` 0.13.0 | FFmpeg compilado para WebAssembly (single-thread) | GPL-2.0-or-later | © equipe FFmpeg e contribuidores — `vendor/ffmpeg/GPL-2.0.txt` e `vendor/ffmpeg/LICENSE-ffmpeg-core.txt` |
| `@chimok/jpegtran-js` 0.9.1 | Rotação/espelhamento de JPEG sem perda | MIT + IJG (libjpeg) | © SpotlightOn e contribuidores; © Independent JPEG Group — `vendor/jpegtran/LICENSE` |
| Fraunces | Tipografia | SIL OFL 1.1 | © 2018 The Fraunces Project Authors — `assets/fonts/OFL-Fraunces.txt` |
| Manrope | Tipografia | SIL OFL 1.1 | © 2018 The Manrope Project Authors — `assets/fonts/OFL-Manrope.txt` |
| DM Mono | Tipografia | SIL OFL 1.1 | © 2020 The DM Mono Project Authors — `assets/fonts/OFL-DMMono.txt` |

O Cúpula Meta usa o FFmpeg como ferramenta separada, executada localmente pelo navegador; não é derivado do FFmpeg nem endossado pela equipe FFmpeg. Se você redistribuir o projeto com esses componentes, mantenha os avisos e licenças correspondentes.

## Licença do projeto

O código próprio, o design, os textos, a identidade visual e a documentação do Cúpula Meta estão sob a **Licença Cúpula Meta 1.0 — Uso Permitido; Cópia, Plágio e Clonagem Proibidos** (arquivo [`LICENSE`](LICENSE)):

- **Permitido:** usar o Cúpula Meta para processar arquivos próprios ou autorizados e manter uma cópia para uso pessoal.
- **Proibido:** copiar, reproduzir, **plagiar, clonar**, modificar, redistribuir, publicar, vender ou criar obras derivadas sem autorização prévia, expressa e por escrito de Dev Vyctor — ainda que com atribuição. Também é proibido remover a autoria ou os avisos de titularidade gravados no código-fonte e usar a obra, o código ou a interface como material de treinamento ou referência de clonagem para IA sem autorização.
- **Avisos dentro do código:** cada arquivo próprio (`index.html`, `css/styles.css`, `js/*.js`, servidores locais, `.bat` e arquivos de configuração) traz no cabeçalho a autoria, a titularidade de Dev Vyctor e a proibição de cópia, plágio e clonagem. Esses avisos valem pelo simples acesso ou uso, independentemente de a pessoa baixar o `LICENSE`.

Para autorizações e contato, procure **Dev Vyctor** pelos canais oficiais do projeto.

---

© 2026 Cúpula Meta · Autoria e titularidade: **Dev Vyctor** · Uso permitido; cópia, plágio e clonagem proibidos.
