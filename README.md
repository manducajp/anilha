# Anilha

Aplicativo de musculação para o celular. Abre o treino em uma lista, deixa fazer os exercícios em qualquer ordem, registra cada série com um toque, conta o descanso e sugere a carga do próximo treino. Pergunta como está a lombar antes e depois, e segura as cargas quando a dor aumenta. Funciona sem internet e sem login: os treinos ficam só no aparelho, e o backup é um arquivo que a pessoa salva.

É JavaScript puro em módulos. Não há instalação nem etapa de build.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `data.js` | Programa de treino, exercícios, trocas, cargas e estudos |
| `logic.js` | Regras: sugestão de carga, dor, volume semanal, leitura de backup |
| `store.js` | Estado e gravação na chave `anilha` do `localStorage`; única porta para os dados |
| `app.js` | Escolhe a tela, desenha e encaminha os toques e o botão voltar |
| `telas-treino.js`, `telas-dados.js` | HTML das telas |
| `ui.js`, `aparelho.js`, `arraste.js` | Peças de tela e ícones; som, vibração e tela ligada; mudar a ordem arrastando |
| `figuras.js`, `corpo-formas.js` | Desenho do exercício e mapa do corpo; contornos do mapa |
| `desenhos/` | Duas poses por exercício, em SVG (CC BY-SA 4.0) |
| `fontes/`, `licencas/` | Letra dos números e títulos; licenças do que veio de fora |
| `style.css`, `index.html`, `icons/`, `manifest.webmanifest` | Aparência e instalação |
| `sw.js` | Cópia dos arquivos para uso sem internet |
| `testes.html` | Testes das regras, do estado e dos toques principais |

## Mudar o treino

Edite `DAYS` em `data.js`. Os treinos não têm dia fixo: a ordem da lista é a sequência em que o Início os sugere, e a meta é um de cada por semana. Cada linha é `s(id, exercício, séries, mínimo, máximo, descanso em segundos)`. Um sétimo valor, opcional, é o `id` da linha com que ele combina para alternar séries. O exercício precisa existir em `EX`. Não reaproveite o `id` de uma linha para outro exercício: o histórico é ligado a ele. Se tirar um dia, ponha o nome dele em `OLD_DAYS`.

## Desenho de um exercício

Ponha `id-1.svg` e `id-2.svg` em `desenhos/`, só com o traço e sem fundo, e inclua o `id` em `DESENHOS`, em `figuras.js` e em `sw.js`. Antes, confira se as poses combinam com a dica do exercício. Sem desenho, a tela mostra o músculo no mapa do corpo.

## Créditos

- Desenhos: [Everkinetic](https://github.com/everkinetic/data), de Greg Priday, CC BY-SA 4.0. Veja `desenhos/LICENCA.md`.
- Mapa do corpo: [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter), MIT.
- Ícones: [Phosphor](https://github.com/phosphor-icons/core), MIT.
- Letra: [Barlow](https://github.com/jpt/barlow), OFL 1.1.
- Curvas de movimento: [skills de Emil Kowalski](https://github.com/emilkowalski/skills), MIT.

## Testar

Sirva a pasta por HTTP (abrir o arquivo direto não funciona) e abra `testes.html`. Os testes usam armazenamento falso e não tocam nos treinos do navegador.

## Publicar

**Aumente a versão de `CACHE` em `sw.js` a cada publicação.** Sem isso, quem já usa o aplicativo continua vendo a versão antiga. Arquivo novo também precisa entrar na lista `FILES`.
