# Anilha

Aplicativo de musculação para o celular. Mostra um exercício por vez, registra cada série com um toque, conta o descanso e sugere a carga do próximo treino. Pergunta como está a lombar antes e depois, e segura as cargas quando a dor aumenta. Funciona sem internet e sem login: os treinos ficam só no aparelho, e o backup é um arquivo que a pessoa salva.

É JavaScript puro em módulos. Não há instalação nem etapa de build.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `data.js` | Programa de treino, exercícios, trocas, cargas e estudos |
| `logic.js` | Regras: sugestão de carga, dor, volume semanal, leitura de backup |
| `store.js` | Estado e gravação na chave `anilha` do `localStorage`; única porta para os dados |
| `app.js` | Escolhe a tela, desenha e encaminha os toques e o botão voltar |
| `telas-treino.js`, `telas-dados.js` | HTML das telas |
| `ui.js`, `aparelho.js` | Peças de tela; som, vibração e tela ligada |
| `style.css`, `index.html`, `icons/`, `manifest.webmanifest` | Aparência e instalação |
| `sw.js` | Cópia dos arquivos para uso sem internet |
| `testes.html` | Testes das regras e do estado |

## Mudar o treino

Edite `DAYS` em `data.js`. Cada linha é `s(id, exercício, séries, mínimo, máximo, descanso em segundos)`. O exercício precisa existir em `EX`. Não reaproveite o `id` de uma linha para outro exercício: o histórico é ligado a ele. Se tirar um dia, ponha o nome dele em `OLD_DAYS`.

## Testar

Sirva a pasta por HTTP (abrir o arquivo direto não funciona) e abra `testes.html`. Os testes usam armazenamento falso e não tocam nos treinos do navegador.

## Publicar

**Aumente a versão de `CACHE` em `sw.js` a cada publicação.** Sem isso, quem já usa o aplicativo continua vendo a versão antiga. Arquivo novo também precisa entrar na lista `FILES`.
