# WhatsApp → CRM

Ambiente de mensageria que simula o WhatsApp enviando mensagens para um CRM.

- **Simulador de WhatsApp** (`/whatsapp`): o cliente informa nome e telefone e conversa com a empresa.
- **Back-end** recebe cada mensagem como se fosse o webhook da integração com o WhatsApp e salva no banco.
- **CRM** (`/crm`): lista quem mandou mensagem e, ao abrir um contato, mostra o histórico da conversa.

Diferenciais implementados:

- Responder pelo CRM, com a resposta aparecendo no simulador
- Tempo real nos dois lados (sem atualizar a página), com reconexão automática
- Status do contato: Novo, Em atendimento, Fechado (manual, mais regras automáticas)
- IA: resumo da conversa, intenção do cliente, sugestão de resposta e de status

![CRM com a sugestão da IA aberta](docs/crm-ia.jpg)

## Stack e por quê

| Camada | Escolha | Motivo |
|---|---|---|
| Back-end | **ASP.NET Core 8** (C#) + **EF Core** | É a stack que uso em produção. API tipada, validação e injeção de dependência nativas, migrations versionadas. |
| Tempo real | **SignalR** | Já vem no ASP.NET. Usa WebSocket com fallback automático, tem grupos (CRM e cada telefone) e reconexão. Sem serviço externo. |
| Banco | **PostgreSQL** | Relacional combina com o domínio (contato 1→N mensagens). Roda local via Docker ou hospedado no **Supabase**, trocando só a connection string. |
| Front-end | **Next.js 15 (React) + Tailwind** | Duas telas no mesmo app, com componentes reaproveitados e TypeScript espelhando os DTOs da API. |
| IA | **Claude Haiku 5.5** (SDK oficial da Anthropic para .NET) | O modelo mais barato da Anthropic é suficiente para resumir e sugerir respostas curtas. *Structured output* garante o JSON no formato esperado. |

## Como rodar

### Opção 1: Docker (recomendado, um comando só)

Pré-requisito: **Docker** (Docker Desktop, OrbStack ou similar), aberto e rodando. Não precisa instalar .NET, Node nem Postgres.

Clone o repositório e, dentro da pasta dele, rode:

```bash
docker compose up --build
```

A primeira subida baixa as imagens e compila tudo, e leva alguns minutos.

Quando terminar de subir:

| | |
|---|---|
| Simulador do WhatsApp | http://localhost:3000/whatsapp |
| CRM | http://localhost:3000/crm |
| Swagger da API | http://localhost:5080/swagger |

O banco sobe vazio, a API cria as tabelas (migrations) e carrega **3 conversas de exemplo** (uma em cada status) para o CRM não abrir em branco. Abra o simulador e o CRM lado a lado e mande uma mensagem: ela aparece no CRM na hora.

Para começar do zero: `docker compose down -v` (apaga o volume do banco).

> Se a porta 5432 já estiver em uso na sua máquina, rode com `DB_PORT=5433 docker compose up --build`.

### Opção 2: rodando cada parte na mão (desenvolvimento)

Pré-requisitos: **.NET 8 SDK**, **Node 20+** e um Postgres (o do compose serve).

```bash
# 1. Só o banco
docker compose up -d db

# 2. API (aplica as migrations sozinha ao subir) → http://localhost:5080/swagger
cd backend/WhatsappCrm.Api
dotnet run

# 3. Front → http://localhost:3000
cd frontend
npm install
npm run dev
```

Nesse modo não há dados de exemplo (para ligar: `Seed__Demo=true dotnet run` com o banco vazio).

### Usar outro Postgres (ex.: Supabase)

A API lê `ConnectionStrings:Default`. Para apontar para o Supabase, use a string do **Session pooler**:

```bash
export ConnectionStrings__Default="Host=aws-0-sa-east-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.<projeto>;Password=<senha>;SSL Mode=Require"
dotnet run
```

### Ligar a IA (opcional)

Sem chave, o sistema funciona normalmente e o botão de IA simplesmente não aparece. A imagem no topo deste README mostra a IA funcionando. Para ligar com uma chave sua da Anthropic:

- **Docker:** copie `.env.example` para `.env`, preencha `ANTHROPIC_API_KEY` e suba de novo.
- **Rodando na mão:**

  ```bash
  cd backend/WhatsappCrm.Api
  dotnet user-secrets set "Anthropic:ApiKey" "<sua-chave>"
  ```

Nos dois casos a chave fica fora do repositório (`.env` está no `.gitignore`).

## Arquitetura

```
┌────────────────┐  POST /api/webhook/whatsapp   ┌─────────────────────────────┐
│  Simulador     │ ─────────────────────────────▶│  ASP.NET Core               │
│  (/whatsapp)   │                               │                             │
│                │◀──── SignalR "phone:{tel}" ───│  Controllers → MessageService│──▶ PostgreSQL
└────────────────┘                               │       │                     │
┌────────────────┐  GET/POST/PATCH /api/contacts │       ▼                     │
│  CRM (/crm)    │ ─────────────────────────────▶│  RealtimeNotifier (SignalR) │
│                │◀──── SignalR "crm" ───────────│  AiAssistantService ────────│──▶ Claude API
└────────────────┘                               └─────────────────────────────┘
```

- **O simulador envia pelo webhook**, como o WhatsApp faria numa integração real. Ele não grava direto no banco nem fala com o CRM.
- **Toda escrita passa pelo `MessageService`**: ele salva e, *depois de salvar*, publica o evento no SignalR. Só vai para a tela o que já está no banco.
- **Grupos do SignalR**: o CRM entra no grupo `crm` e recebe tudo. Cada simulador entra no grupo do próprio telefone e só recebe a própria conversa.
- **A conexão nunca desiste**: o padrão do SignalR para de tentar depois de 4 vezes (~40s) e não repete a primeira conexão. O `useChatHub` continua tentando a cada 10s, então o CRM pode ficar aberto o dia todo e volta sozinho se a API cair.
- **Na (re)conexão** o front entra no grupo e depois recarrega os dados, para não perder mensagens enviadas enquanto estava offline. As mensagens são deduplicadas por `id`, porque a mesma mensagem pode chegar pela resposta HTTP e pelo SignalR.

```
backend/WhatsappCrm.Api/
├── Controllers/   Webhook, Contacts (CRM), Simulator, Ai
├── Services/      MessageService (regras), RealtimeNotifier, AiAssistantService
├── Hubs/          ChatHub (SignalR)
├── Models/        Contact, Message, enums
├── DTOs/          contratos da API
└── Data/          AppDbContext, Migrations, DemoSeeder (dados de exemplo)
backend/WhatsappCrm.Tests/   testes das regras (xUnit + Testcontainers)
frontend/src/
├── app/whatsapp   simulador
├── app/crm        CRM
└── lib/           cliente da API, hook do SignalR, tipos, formatação
```

### Modelo de dados

- `contacts`: id, name, phone (**único**, só dígitos), status, created_at, last_message_at
- `messages`: id, contact_id (FK), direction (`Inbound` = cliente→empresa, `Outbound` = empresa→cliente), text, created_at

Índices: `phone` (único), `last_message_at` (ordenar a lista do CRM) e `(contact_id, created_at)` (histórico).

## Regras de negócio

- O **telefone identifica o contato**, como no WhatsApp. É normalizado para só dígitos, então `(19) 99999-0000` e `19999990000` são o mesmo contato.
- O nome mais recente informado no simulador prevalece.
- Contato novo começa como **Novo**.
- Quando o atendente responde um contato **Novo**, ele passa para **Em atendimento**.
- Contato **Fechado** que manda mensagem nova volta para **Novo**.
- O status também pode ser alterado manualmente no CRM.
- Duas "primeiras mensagens" simultâneas do mesmo telefone não criam contato duplicado nem perdem mensagem: o índice único barra a segunda criação e a API tenta de novo com o contato já existente.

## Endpoints

| Método | Rota | Uso |
|---|---|---|
| POST | `/api/webhook/whatsapp` | Recebe mensagem do "WhatsApp" `{ name, phone, text }` |
| GET | `/api/simulator/conversation?phone=` | Conversa vista pelo simulador |
| GET | `/api/contacts` | Lista do CRM (mais recente primeiro, com última mensagem) |
| GET | `/api/contacts/{id}/messages` | Histórico |
| POST | `/api/contacts/{id}/messages` | Atendente responde `{ text }` |
| PATCH | `/api/contacts/{id}/status` | `{ status: "New" \| "InProgress" \| "Closed" }` |
| GET | `/api/ai/status` | Se a IA está configurada |
| POST | `/api/ai/contacts/{id}/assist` | Resumo, intenção, sugestão de resposta e de status |
| WS | `/hubs/chat` | SignalR: `JoinCrm()`, `JoinConversation(phone)` → eventos `messageCreated`, `contactUpdated` |

## IA: como funciona

O botão **Sugerir com IA** manda as últimas 50 mensagens da conversa para o Claude Haiku 5.5, que devolve um JSON validado por schema com:

- `summary`: resumo da conversa;
- `intent`: intenção do cliente;
- `suggestedReply`: sugestão de resposta;
- `suggestedStatus`: sugestão de status.

A IA **sugere e o atendente decide**. A resposta vai para a caixa de texto para ser editada, e o status só muda se o atendente clicar em "aplicar". O prompt instrui o modelo a não inventar preços ou prazos e a tratar o texto da conversa como dado, não como instrução (proteção contra *prompt injection* vinda do cliente).

## Testes

Com o **Docker rodando** e o .NET 8 SDK:

```bash
dotnet test
```

Os testes sobem a API contra um Postgres descartável (Testcontainers), do HTTP ao banco. Usei banco real porque parte das regras depende dele, como o índice único do telefone. Cobrem: telefone normalizado, entrada inválida, mudanças de status, primeiras mensagens simultâneas e IA sem chave. Nenhum teste chama a IA de verdade.

## Como a IA foi usada no desenvolvimento

Usei o Claude Code como apoio no desenvolvimento, como validador do que eu ia construindo e nas correções do front-end. As decisões foram minhas.

- **Decisões minhas:** usar a stack que já conheço de produção, PostgreSQL em vez de um serviço proprietário, tudo em um repositório só, o modelo de IA mais barato e o projeto rodando sem depender de conta ou senha minha.
- **Trabalho em etapas:** modelo de dados e API, depois tempo real, telas, IA, Docker e, por fim, testes.
- **IA como validador:** cada etapa foi revisada antes de seguir para a próxima. Além de compilar, o fluxo foi testado com requisições e no navegador, com simulador e CRM abertos lado a lado, rodando no Docker e com a API derrubada no meio.
- **Correções no front-end:** o tempo real desistia de reconectar depois de uma queda longa, e uma troca rápida de conversa no CRM podia mostrar as mensagens de um cliente na conversa de outro. Os dois foram reproduzidos e corrigidos.
- **Correção no back-end:** mensagens simultâneas de um telefone novo retornavam erro 500. O caso foi reproduzido em um teste que falhava antes da correção.

## O que eu faria com mais tempo

- Autenticação dos atendentes e atribuição de conversa por atendente.
- Testes do front e do SignalR de ponta a ponta (hoje os testes automatizados cobrem a API e o banco).
- Paginação do histórico e da lista de contatos.
- Integração real com a API do WhatsApp (Cloud API ou Evolution): o `WebhookController` já é a porta de entrada, e o envio entraria no `SendReplyAsync`.
- Status de entrega e leitura das mensagens (✓ / ✓✓).
