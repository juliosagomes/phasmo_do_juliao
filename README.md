# Phasmo do Julião

Terror cooperativo no navegador, para 1 a 4 jogadores. O fantasma é controlado por uma IA, a Claude (Haiku 5.5) ou o Gemini (Flash-Lite), à sua escolha. Ele ouve o que vocês falam no microfone, responde com voz e decide como agir. O objetivo é descobrir o nome dele e como morreu, anotar no diário e sair vivo.

Endereço publicado: https://phasmo-do-juliao.juliosagomes.workers.dev

## Como jogar

- Use Chrome ou Edge (o reconhecimento de fala não funciona no Firefox) e fone de ouvido.
- Um jogador cria a sala e passa o código de 4 letras. Os outros entram com o código.
- Conversem entre vocês pelo Discord. O jogo só escuta o microfone para o fantasma.
- A casa é antiga, de um andar, com nove cômodos: quarto do casal, quarto das crianças, banheiro e escritório de um lado do corredor; hall de entrada, sala de estar, sala de jantar e cozinha do outro. Lá fora ficam a varanda, o quintal com o poço e a van. A tecla Tab abre a planta da casa.
- O fantasma ouve quem está no mesmo cômodo que ele ou num cômodo vizinho, desde que não esteja longe demais (11 m).
- Gritar perto dele aumenta a raiva. Com raiva acima de 70, ou com a sanidade média do grupo abaixo de 40, ele pode caçar.
- De vez em quando ele aparece por alguns segundos, perto de quem estiver no cômodo. Ver o fantasma derruba a sanidade.
- Na caçada ele aparece, as portas trancam e ele persegue quem estiver mais perto. Quem for tocado morre e vira espectador. Dá para se esconder em três lugares: o guarda-roupa do quarto do casal, o armário do quarto das crianças e a despensa da cozinha. Falar alto lá dentro entrega você.
- Sinais da casa: o relógio do hall para quando o fantasma está lá, e a cadeira de balanço da sala balança sozinha quando ele está na sala.
- O termômetro no canto da tela ajuda a achar o fantasma: o cômodo onde ele está é mais frio.
- Para vencer: nome e causa da morte certos no diário (tecla J) e pelo menos uma pessoa viva. Quando todos os vivos estiverem na van, alguém abre o diário e clica em "Encerrar investigação".

| Tecla | Ação |
|---|---|
| WASD, mouse | andar e olhar (clique na tela para capturar o mouse) |
| Shift | correr por alguns segundos |
| F | lanterna |
| E | interruptor, porta, armário |
| J | diário |
| Tab | planta da casa |
| T | digitar uma fala (em CAIXA ALTA conta como grito) |
| M | microfone mudo |
| F3 | painel de depuração |
| F4, F6, F7, F8 | só no host: forçar caçada, forçar chamada da IA, raiva +20, mostrar a ficha |

## Rodar no seu computador

Precisa do Node.js 20 ou mais novo (https://nodejs.org).

```
npm install
npm run dev
```

Isso sobe duas coisas: o site em http://localhost:5173 e o Worker do fantasma em http://localhost:8787. Sem chave da API o Worker roda em modo de teste, com um fantasma falso de respostas prontas. Dá para testar tudo assim sem gastar nada.

Para usar uma IA de verdade no computador, crie o arquivo `worker/.dev.vars` (copie de `worker/.dev.vars.example`) com a chave de uma das duas:

```
ANTHROPIC_API_KEY=sua-chave-da-anthropic
GEMINI_API_KEY=sua-chave-do-google
```

Pode deixar só uma. Com as duas, o Worker usa a Claude, a não ser que você acrescente `PROVIDER=gemini`. Pare o `npm run dev` (Ctrl+C) e rode de novo. Na tela de espera da sala aparece qual IA e qual modelo estão em uso. O arquivo `.dev.vars` está no `.gitignore` e não vai para o git.

Para conferir a chave e o cache sem abrir o jogo, com o `npm run dev` rodando:

```
node worker/test/smoke.mjs
```

O script cria uma ficha e faz três chamadas. Com a Claude, `cache_lido` deve ser maior que zero a partir da segunda. Com o Gemini o cache é automático e pode não aparecer, porque o prompt do fantasma é menor que o mínimo que o Google exige para cachear em alguns modelos.

### Testar com 2 jogadores no mesmo computador

1. Abra http://localhost:5173 numa janela do Chrome, digite um nome e clique em "Criar sala".
2. Abra uma segunda janela (Ctrl+N, não uma aba nova) em http://localhost:5173, digite outro nome, o código da sala e "Entrar".
3. Deixe as duas janelas lado a lado. O Chrome desacelera abas em segundo plano, e o jogo do host para de atualizar se a aba dele ficar escondida.
4. No host, clique em "Começar".
5. As duas janelas usam o mesmo microfone, então as duas mandariam a mesma frase. Para testar, deixe uma janela no mudo (M) e use a tecla T para digitar falas.

### Testes automáticos

```
npm test
```

Testam as regras do motor do fantasma (cooldowns, limite de 2 ações, regras da caçada, respostas inválidas), a planta da casa e as rotas do Worker (CORS, limite de requisições, tamanho do corpo).

## Mudar o fantasma

- Personalidade, estilo de fala e regras de pistas: `worker/prompts/ghost-prompt.md`.
- Como as fichas são criadas: `worker/prompts/create-prompt.md`.
- Números do jogo (velocidade, sanidade, cooldowns, duração da caçada, tick de 25 s): `client/src/config.js`, no objeto `BAL`.

No computador, salvar o `.md` já vale na próxima chamada. No site publicado, rode `npm run deploy:worker` depois de editar.

## Publicar (passo a passo)

O jogo tem duas partes no Cloudflare, as duas grátis para este uso: o site (arquivos estáticos) e o Worker do fantasma, que guarda a chave da API. A chave nunca vai para o navegador dos jogadores.

### 1. Contas

- Cloudflare: crie em https://dash.cloudflare.com/sign-up.
- Uma chave de IA (só uma das duas é necessária):
  - Claude: em https://console.anthropic.com, crie uma chave em "API Keys", coloque créditos em "Billing" e defina um limite de gasto mensal em "Limits".
  - Gemini: em https://aistudio.google.com, crie uma chave em "Get API key". No nível gratuito, o Google pode usar o conteúdo enviado (aqui, a transcrição do que vocês falam) para melhorar os produtos dele; com faturamento ativado, não. Defina um orçamento no faturamento do Google Cloud.

O limite de gasto importa porque o Worker aceita chamadas de qualquer lugar que conheça o endereço dele (o CORS só impede outros sites, não scripts).

### 2. Entrar no Cloudflare pelo terminal

Na pasta do projeto:

```
npx wrangler login
```

Abre o navegador para você autorizar. Para conferir: `npx wrangler whoami`.

### 3. Publicar o Worker do fantasma

```
npm run deploy:worker
```

No fim aparece o endereço, algo como `https://phasmo-do-juliao-fantasma.SEU-USUARIO.workers.dev`.

### 4. Guardar a chave da API como secret

Rode num terminal seu (PowerShell ou Prompt de Comando), não pelo `!` do Claude Code, porque o comando pede a chave e ela não deve aparecer na conversa:

```
cd worker
npx wrangler secret put GEMINI_API_KEY
cd ..
```

Para a Claude, troque `GEMINI_API_KEY` por `ANTHROPIC_API_KEY`. O comando pede a chave: cole e aperte Enter. O valor fica guardado no Cloudflare e não aparece em nenhum arquivo. Para trocar a chave, rode o mesmo comando de novo.

Também dá pelo painel do Cloudflare: Workers & Pages, phasmo-do-juliao-fantasma, Settings, Variables and Secrets, Add, tipo Secret.

Se guardar as duas chaves, escolha qual usar em `PROVIDER` no `worker/wrangler.jsonc` (`"claude"` ou `"gemini"`) e publique o Worker de novo. O modelo de cada uma fica em `MODEL` (Claude) e `GEMINI_MODEL` (Gemini).

Teste: abra `https://phasmo-do-juliao-fantasma.SEU-USUARIO.workers.dev/health`. Deve mostrar `"modo":"gemini"` ou `"modo":"claude"`.

### 5. Apontar o site para o Worker

Edite `client/.env.production` e coloque o endereço do passo 3:

```
VITE_WORKER_URL=https://phasmo-do-juliao-fantasma.SEU-USUARIO.workers.dev
```

### 6. Publicar o site

```
npm run deploy:client
```

O endereço aparece no fim, algo como `https://phasmo-do-juliao.SEU-USUARIO.workers.dev`. O Cloudflare hoje publica projetos novos do Pages como Workers com arquivos estáticos; para um site estático o resultado é o mesmo.

### 7. Liberar o endereço do site no Worker

Em `worker/wrangler.jsonc`, coloque o endereço do passo 6 em `ALLOWED_ORIGINS` (separe vários endereços com vírgula) e publique o Worker de novo:

```
npm run deploy:worker
```

Pronto. Mande o endereço do site para os amigos.

## Custo e acompanhamento

Cada chamada ao fantasma usa uns 1.700 tokens de entrada e uns 150 de saída. Uma partida de 20 minutos faz perto de 100 chamadas. Com os preços de dezembro de 2026:

| IA | Preço por milhão (entrada / saída) | Por partida, aproximado |
|---|---|---|
| Claude Haiku 5.5 | US$ 0,10 / US$ 0,50 (com cache da maior parte da entrada) | US$ 0,02 |
| Gemini 3.5 Flash-Lite | US$ 0,30 / US$ 2,50 | US$ 0,09 |

Os preços mudam; confira nas páginas de preço da Anthropic e do Google. O Google anunciou aumento a partir de janeiro de 2027 para alguns modelos.

O Worker escreve no log a contagem de tokens de cada chamada e uma estimativa em dólar:

```
[ghost/think] claude/claude-haiku-5-5 sala=ABCD entrada=412 cache_lido=1650 cache_gravado=0 saida=96 stop=end_turn 820ms ~US$0.000106
```

- No computador, o log aparece no terminal do `npm run dev`.
- Publicado: `cd worker` e `npx wrangler tail`, ou no painel do Cloudflare em Workers & Pages, phasmo-do-juliao-fantasma, Logs.

O painel F3 mostra os mesmos números da última chamada.

Limites do Worker: 20 requisições por minuto por sala e corpo de até 16 KB.

## Problemas comuns

- **"Não achei o Worker do fantasma"**: o Worker não está rodando (`npm run dev`) ou `VITE_WORKER_URL` está errado.
- **"origem não permitida" no console**: o endereço do site não está em `ALLOWED_ORIGINS` (passo 7).
- **Microfone "negado"**: clique no cadeado da barra de endereço e permita o microfone. O site precisa estar em `https` ou em `localhost`.
- **O fantasma não responde ao que eu falo**: veja no F3 se a sua fala aparece com 👂. Se aparece sem, você está longe dele; chegue mais perto.
- **Não conecta na sala**: a conexão entre jogadores é direta (WebRTC). Algumas redes, como 4G e redes de empresa, bloqueiam. Tente outra rede.

## Estrutura

```
client/          site (Vite + three.js)
  src/world/     planta (rooms.js), casa, móveis, lado de fora, texturas, fantasma
  src/player/    controles, lanterna, mão em primeira pessoa, bonecos dos jogadores
  src/render/    pós-processamento (brilho, granulação, vinheta, distorção do medo)
  public/textures/ texturas fotográficas
  src/net/       PeerJS: sala, host e convidados
  src/game/      host.js (regras da partida, só no host) e client.js (o que cada jogador vê)
  src/ghost/     brain.js (quando chamar a IA), engine.js (o que é aceito)
  src/audio/     fala, volume do microfone, voz do fantasma, sons
  src/ui/        HUD, diário, planta (Tab), painel F3
worker/          proxy para a IA (Claude ou Gemini); a chave fica aqui
  src/providers/ uma implementação por IA
  prompts/       prompts do fantasma e da ficha
shared/          definições usadas pelos dois lados (cômodos, ações, causas)
```

A voz do fantasma usa a síntese de voz do navegador. Há um esqueleto para trocar por um serviço de TTS que devolve áudio (`ExternalTtsVoice` em `client/src/audio/ghost-voice.js` e a rota `/ghost/tts` do Worker, que hoje responde 501).

## Créditos

As texturas fotográficas em `client/public/textures` são do [Poly Haven](https://polyhaven.com) (licença CC0), reduzidas para 512 px. Papéis de parede, tapetes, quadros, céu e o mostrador do relógio são desenhados pelo próprio jogo. Móveis, casa, bonecos e fantasma são montados com formas simples do three.js.
