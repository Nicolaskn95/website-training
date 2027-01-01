# Monitor de Concursos Públicos

Aplicação Next.js (App Router) que coleta concursos públicos, deduplica no MongoDB, cruza com
regras de alerta e envia notificações para o Telegram. A coleta é disparada periodicamente por um
workflow do GitHub Actions.

- **Fontes**
  - **PCI Concursos**: scraping (cheerio) das listagens regionais e nacional de concursos abertos.
  - **Querido Diário** (Open Knowledge Brasil): busca nos diários oficiais dos municípios
    (códigos IBGE) das regras ativas, por termos de abertura/autorização de concurso.
- **Painel** (`/`): feed com busca, filtros rápidos (UF, status, fonte, período, favoritos, "meus
  alertas"), favoritos e status da última coleta.
- **Alertas** (`/alertas`): CRUD de regras com UFs, municípios IBGE e palavras-chave de
  inclusão/exclusão.
- **Acesso** protegido por senha única (cookie de sessão assinado com HMAC).

## Stack

Next.js 16 (App Router, Cache Components, Server Actions) · TypeScript estrito · Tailwind CSS v4 +
shadcn/ui (Base UI) + Lucide · MongoDB com Mongoose · Zod · cheerio · Vitest.

## Como funciona

```
GitHub Actions (cron) ──POST + Bearer──▶ /api/cron/monitor
                                            │
                     regras ativas ◀────────┤
                                            ├─▶ PCI Concursos (regiões das UFs das regras + nacional)
                                            ├─▶ Querido Diário (municípios IBGE das regras, últimos 7 dias)
                                            │
                          upsert por hashId (SHA-256 canônico) → só os novos seguem
                                            │
                          matcher (UF/município + palavras-chave) → matchedRuleIds
                                            │
                          Telegram: até 20 alertas por execução + resumo do excedente
```

- **Deduplicação**: `hashId` é o SHA-256 de uma representação canônica (chaves ordenadas, texto
  sem acento/minúsculo). PCI usa a URL normalizada; Querido Diário usa município + data + edição.
  Índice único no MongoDB garante que cada concurso entre uma única vez.
- **Envio confiável**: cada alerta é "reservado" atomicamente (`notifiedAt`) antes do envio e
  liberado se o Telegram falhar, então nada é duplicado em execuções simultâneas e falhas são
  reenviadas na execução seguinte. 429 do Telegram respeitam `retry_after`.
- **Sem enxurrada**: se houver mais de 20 correspondências pendentes (ex.: primeira execução de uma
  regra ampla), as 20 mais antigas vão individualmente e o restante vira uma mensagem-resumo com link
  para o painel.
- Regras novas valem para concursos **encontrados a partir de então**; o que já está no banco não é
  reprocessado.

### Semântica das regras

Um concurso casa com uma regra quando **todas** as condições abaixo valem:

1. **Local** — sem UFs e sem municípios: qualquer lugar. Caso contrário, basta estar em **uma** das
   UFs **ou** em um dos municípios (pelo código IBGE ou, para o PCI, pelo nome + UF resolvidos via
   API do IBGE ao salvar a regra).
2. **Palavras-chave** — se houver, ao menos uma precisa aparecer.
3. **Exclusões** — nenhuma pode aparecer.

A comparação ignora acentos e maiúsculas e respeita palavras inteiras ("ti" não casa com
"estatística"). Concursos de abrangência nacional (sem UF) só casam com regras sem filtro de local.

## Rodando localmente

Pré-requisitos: Node 20.9+ (testado com Node 24) e um MongoDB (Atlas gratuito ou local).

```bash
npm install
cp .env.example .env.local      # preencha os valores
# MongoDB local, se preferir:
docker run -d --name mongo -p 27017:27017 mongo:8
npm run dev                     # http://localhost:3000
```

Disparar a coleta manualmente (ou use o botão "Executar coleta agora" no painel):

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/monitor
```

> Em `localhost` as mensagens do Telegram saem sem o botão "Abrir painel", porque o Telegram recusa
> botões com URL local. Os botões "Ver edital" funcionam normalmente.

### Variáveis de ambiente

| Variável | Descrição |
| --- | --- |
| `MONGODB_URI` | String de conexão (`mongodb://` ou `mongodb+srv://`). |
| `TELEGRAM_BOT_TOKEN` | Token do bot criado no [@BotFather](https://t.me/BotFather). |
| `TELEGRAM_CHAT_ID` | Chat que recebe os alertas (veja abaixo). |
| `CRON_SECRET` | Segredo do endpoint de cron (≥ 32 caracteres; `openssl rand -hex 32`). |
| `APP_PASSWORD` | Senha de acesso ao painel (≥ 8 caracteres). |
| `SESSION_SECRET` | Chave HMAC do cookie de sessão (≥ 32 caracteres). |
| `APP_URL` | *(opcional)* URL pública, usada no botão "Abrir painel". |
| `QUERIDO_DIARIO_API_URL` | *(opcional)* Sobrescreve o endereço da API do Querido Diário. |

As variáveis são validadas com Zod sob demanda: `next build` funciona sem elas, e o painel mostra
qual variável está inválida.

### Telegram

1. Crie um bot com o [@BotFather](https://t.me/BotFather) (`/newbot`) e copie o token.
2. Mande qualquer mensagem para o bot (ou adicione-o a um grupo).
3. Abra `https://api.telegram.org/bot<TOKEN>/getUpdates` e copie `message.chat.id`
   (grupos têm id negativo).
4. No painel, clique em **Testar Telegram** (ou
   `curl -X POST -H "Authorization: Bearer $CRON_SECRET" <APP_URL>/api/test-telegram`).

## Deploy (Vercel + GitHub Actions)

1. Suba o repositório no GitHub e importe o projeto na Vercel.
2. Cadastre as variáveis de ambiente na Vercel (incluindo `APP_URL` com o domínio do projeto).
   No MongoDB Atlas, libere o acesso de rede para a Vercel (ex.: `0.0.0.0/0` com usuário de senha
   forte, ou a integração oficial Atlas ↔ Vercel).
3. No GitHub, em *Settings → Secrets and variables → Actions*, crie:
   - `APP_URL` — ex.: `https://seu-projeto.vercel.app`
   - `CRON_SECRET` — o mesmo valor configurado na Vercel
4. Rode o workflow **Disparar coleta de concursos** manualmente (*Actions → Run workflow*) e confira
   o resumo da execução e o painel de status.

O workflow (`.github/workflows/trigger-cron.yml`) roda a cada 3 horas entre 06h e 21h (Brasília).
Ajuste o `cron` conforme preferir. O endpoint tem `maxDuration = 60` s e a coleta trabalha com
orçamento de 50 s (timeouts por fonte de 25 s).

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento. |
| `npm run build` / `npm start` | Build e servidor de produção. |
| `npm test` | Testes unitários (hash, matcher, parser do PCI, Telegram, Querido Diário). |
| `npm run typecheck` | Gera os tipos de rota e roda `tsc --noEmit`. |
| `npm run lint` | ESLint. |

## Limitações conhecidas

- **PCI Concursos é scraping**: mudanças no HTML do site quebram o parser. O teste
  `tests/pci-parser.test.ts` usa uma amostra real (`tests/fixtures/pci-sudeste.html`); se a coleta
  do PCI começar a retornar 0 itens, atualize a fixture e os seletores em
  `src/services/providers/pci-concursos.ts`. O PCI não tem listagem de concursos "previstos";
  o status *previsto* vem do Querido Diário (atos que autorizam concurso, comissão organizadora,
  contratação de banca).
- **Querido Diário é ruidoso**: um diário oficial inteiro casa com a busca, então o título é
  extraído do trecho e o resumo mostra os trechos encontrados. Use palavras-chave/exclusões nas
  regras para refinar. Só cobre municípios indexados pelo projeto, e a API às vezes responde devagar
  (a janela de 7 dias faz a execução seguinte recuperar o que faltou). A API mudou de
  `api.queridodiario.ok.org.br` para `api.queridodiario.org.br`; se mudar de novo, use
  `QUERIDO_DIARIO_API_URL`.
- **Em repositórios públicos, o GitHub desativa workflows agendados** após 60 dias sem atividade
  no repositório; reative em *Actions* (ou faça um commit) se isso acontecer.
- `npm audit` aponta vulnerabilidades de DoS na cadeia de dependências do `cheerio`
  (parse5/domutils/css-what) ao processar HTML hostil. O "fix" sugerido é um downgrade para uma
  versão antiga do cheerio, então foi mantida a versão atual; o parser só processa páginas do PCI.
