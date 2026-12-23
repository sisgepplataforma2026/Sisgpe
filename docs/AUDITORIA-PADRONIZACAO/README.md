> ⚠️ **SUBSTITUÍDO em 02/12/2026.** Este relatório descreve a branch `main` (de setembro:
> 174 `.gs`, 97 `.html`, 152 testes), que **não é o sistema atual**. O sistema atual é a branch
> `producao/sisgep` (224 `.gs`, 109 `.html`, 328 testes). A auditoria válida está em
> [`producao-sisgep-9a668d3/README.md`](producao-sisgep-9a668d3/README.md). Os números e achados
> abaixo ficam só como histórico; vários continuam valendo, mas só o novo relatório os confirma
> na base certa.

# Auditoria de padronização, integração e consistência — SISGEP

> **Descreve o repositório (branch `claude/busy-newton-ifxzlp`, 02/12/2026), não necessariamente o que está no ar.**
> Etapa de diagnóstico: nenhum arquivo do sistema foi alterado.
> Régua: o padrão global em 5 camadas definido pelo usuário — Design System → Apresentação → Aplicação → Serviços compartilhados → Dados.

## Como ler a cobertura (item 18)

Cobertura **total** em análise estática automatizada: **todo** arquivo e **toda** função global foi varrido por script
(`gerar-inventario.js`, reexecutável). Isso NÃO é leitura linha a linha: é medição por padrão. Onde o padrão não prova
comportamento, o veredito é "não validado".

| Controle | Total | Examinado | Testado |
|---|---|---|---|
| Arquivos (`.gs` 174 + `.html` 97) | 271 | 271 (100% estático) | 271 carregados pela suíte (`.gs`); `.html` só têm sintaxe/estrutura validada (t46) |
| Módulos (agrupamento por prefixo, ver CSV) | 17 | 17 | 15 com ao menos 1 função citada em teste; **Oftalmologia e Visitas: 0** |
| Submódulos | não medido de forma confiável (depende de decisão de arquitetura, não de arquivo) | — | — |
| Funções globais | 2.521 (975 públicas, 1.546 privadas) | 2.521 (100% estático) | 632 (25%) com nome citado em teste — **citar não é executar** |
| Componentes visuais | ~326 modais, 73 tabelas, 1.049 campos, 1.365 botões (contagem de marcação) | 100% por contagem | `t46` valida só estrutura; comportamento de UI = não testado |
| Integrações (arquivos `.gs`) | DriveApp 38, LockService 53, PropertiesService 53, Firestore 22, UrlFetch 21, MailApp 22, GmailApp 14 | contagem | e-mail/Drive/UrlFetch só registrados no emulador |
| Automações (gatilhos) | 18 handlers distintos em 16 arquivos | inventariadas; confiabilidade **não** auditada | sem teste em ambiente real |
| Suíte de testes | 152 arquivos, 5.255 asserções, **0 falhas** (executada em 02/12/2026) | — | — |
| `t46` integridade | 10 passaram, 0 falharam | — | — |
| Fluxo integrado entre módulos (item 11) | — | — | **não testado** |

Percentuais: estática **100%** · funcional por função **25%** (citação em teste) · integrado **0% medido**.
Não se declara cobertura integral de comportamento.

## Matriz de padronização por módulo (item 17)

Critérios objetivos: **Seg.** = % das funções públicas com sinal de checagem de acesso (portais públicos de propósito, ex.: Voucher, Parque do China, Oftalmologia, baixam esse número); **CSS** = `style=""` + `!important` por 100 linhas de HTML; **Dados** = acesso direto a planilha (`getSheetByName`/`openById`) sem repositório; **Testes** = % das funções com nome citado em algum teste; **Doc.** = `.gs` com comentário de cabeçalho. Limites: ≥90/70 (Seg.), <1/<5 (CSS), ≥60/25 (Testes), ≥90/60 (Doc.). Linguagem, Integração e Reutilização: ver parecer (todos Apps Script/ES5; integração **não validada**).

| Módulo | Arq .gs/.html | Linhas | Funções | Públicas | Seg. (públicas com sinal de auth) | CSS (inline+!important por 100 lin.) | JS (diálogo nativo + onclick) | Dados (acesso direto a planilha) | Testes (funções citadas em teste) | Doc. (.gs com cabeçalho) | Sem referência | Recomendação |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Financeiro | 24/20 | 27203 | 451 | 175 | Não padronizado (55%) | Parcial (3.1) | 221 | Parcial (114) | Não padronizado (9%) | Padronizado (100%) | 55 | Corrigir |
| Ofícios | 14/5 | 18495 | 223 | 60 | Padronizado (93%) | Parcial (2.8) | 77 | Não padronizado (113) | Parcial (48%) | Padronizado (93%) | 26 | Corrigir |
| Núcleo/Infra/Config | 18/10 | 16202 | 214 | 91 | Não padronizado (34%) | Parcial (3.2) | 180 | Não padronizado (42) | Não padronizado (23%) | Parcial (89%) | 37 | Refatorar |
| Recibos | 5/6 | 12853 | 113 | 62 | Não padronizado (68%) | Parcial (2.8) | 40 | Não padronizado (80) | Não padronizado (4%) | Parcial (80%) | 24 | Refatorar |
| Voucher/Benefícios | 17/3 | 12440 | 210 | 71 | Não padronizado (62%) | Padronizado (0.3) | 50 | Não padronizado (97) | Parcial (34%) | Padronizado (94%) | 19 | Corrigir |
| Eventos/Compasso | 25/9 | 11610 | 245 | 97 | Padronizado (95%) | Padronizado (0.8) | 140 | Parcial (16) | Parcial (58%) | Padronizado (100%) | 34 | Manter |
| IA/Sofia/Central e-mail | 11/4 | 9320 | 133 | 71 | Não padronizado (63%) | Parcial (3.6) | 121 | Não padronizado (21) | Não padronizado (11%) | Parcial (64%) | 12 | Refatorar |
| Auditoria/Governança/LGPD/Relatórios | 14/15 | 8939 | 113 | 29 | Parcial (79%) | Parcial (2) | 16 | Não padronizado (15) | Parcial (47%) | Padronizado (100%) | 10 | Corrigir |
| Escolas | 7/2 | 8652 | 149 | 53 | Parcial (89%) | Parcial (1.4) | 36 | Não padronizado (76) | Parcial (37%) | Padronizado (100%) | 5 | Corrigir |
| Sindicalização/Fichas | 5/2 | 5833 | 95 | 33 | Não padronizado (39%) | Parcial (1.1) | 60 | Não padronizado (11) | Não padronizado (17%) | Padronizado (100%) | 11 | Refatorar |
| Jurídico/Negociação/Assembleias | 5/3 | 5461 | 88 | 43 | Padronizado (93%) | Parcial (1.9) | 112 | Não padronizado (4) | Não padronizado (19%) | Padronizado (100%) | 2 | Corrigir |
| Parque do China | 3/3 | 5322 | 148 | 50 | Parcial (88%) | Não padronizado (17.1) | 133 | Não padronizado (27) | Não padronizado (7%) | Padronizado (100%) | 14 | Refatorar |
| RH/Patrimônio | 7/3 | 5178 | 114 | 44 | Padronizado (98%) | Parcial (1.4) | 75 | Não padronizado (19) | Não padronizado (2%) | Padronizado (100%) | 2 | Corrigir |
| Oftalmologia | 1/3 | 4077 | 26 | 16 | Não padronizado (63%) | Parcial (4.3) | 47 | Não padronizado (8) | Não padronizado (0%) | Padronizado (100%) | 1 | Refatorar |
| Associados/Portal | 6/3 | 3655 | 60 | 25 | Parcial (76%) | Parcial (1.4) | 46 | Não padronizado (19) | Não padronizado (20%) | Padronizado (100%) | 6 | Corrigir |
| Visitas | 1/2 | 3596 | 61 | 27 | Parcial (89%) | Parcial (1.7) | 41 | Não padronizado (5) | Não padronizado (0%) | Padronizado (100%) | 7 | Corrigir |
| Bingo | 11/4 | 2430 | 78 | 28 | Parcial (82%) | Padronizado (0.8) | 32 | Padronizado (0) | Parcial (45%) | Padronizado (100%) | 6 | Manter |

Inventário completo: `inventario-arquivos.csv` (271 linhas) e `inventario-funcoes.csv` (2.521 linhas, com visibilidade, sinal de auth, referências e citação em teste).

## Achados críticos (com evidência)

| # | Achado | Evidência | Situação |
|---|---|---|---|
| C1 | **ID da planilha de PRODUÇÃO escrito direto em 4 arquivos**, fora do isolamento de ambiente. Gravidade depende da configuração: `CentralEmailIA.gs:1334` só é usado se `getActiveSpreadsheet()` falhar (provável num web app avulso, não verificado); `Teste.gs` e `DiagnosticoSISGEP.gs` só rodam se alguém os executar no editor; `Reservaparquechina.gs:1965` é constante de backfill. Origem: 3 linhas do backup de 28/07/2026 (anteriores ao isolamento) e 1 de 01/09/2026 (posterior, escrita por Claude). Nenhum teste varre o repositório atrás de ID literal. | `CentralEmailIA.gs:1334`, `DiagnosticoSISGEP.gs:2`, `Reservaparquechina.gs:1965`, `Teste.gs:3,13` | Confirmado no código; efeito real **não testado** |
| C2 | Fragilidade de desenho: `eiaAcessoAutorizado_` devolve `true` se `usuarioAutorizado` não existir. A função existe em `SistemaConfig.gs`; o `return true` é decisão registrada (não derrubar a Central por falha em outro arquivo). Só vira falha aberta se ela for removida ou renomeada. | `CentralEmailIA.gs:752-761` | Confirmado no código; risco condicional |
| C3 | Falha aberta deliberada: coluna `MODULOS` vazia = acesso a TODOS os módulos. | `AcessoModulos.gs` (cabeçalho) | Documentado; risco aceito, a reavaliar antes de comercializar |
| C4 | **Exposição de funções públicas: não existe número firme; ver 'Revisão 2'.** Faixa de 204 a 313 conforme o instrumento; dos que li à mão, 9 são suspeitas reais (todas de telas administrativas) e 9 de 9 já estavam na lista do projeto, exceto `exportarAuditoriaRelatorio`. | `RelatoriosBackend.gs:157`, `MensalidadeCore.gs:269,326,594` | Lido à mão; efeito real depende de como o app está publicado (C6) |
| C5 | `ComprovantesNF.html` (1.611 linhas) é cópia do código de `Comprovantes.gs` num `.html`, não executa e ninguém o inclui (declarado no próprio cabeçalho). | `ComprovantesNF.html:1-6` | Candidato a remoção **não confirmado** (passos 1–5 da REGRA Nº 1 pendentes) |
| C6 | Publicação: `appsscript.json` do repositório diz `access: MYSELF`; os portais públicos exigem acesso aberto. | `appsscript.json` | Real configuração **não validada** |

## Achados de padronização

- **Design System** existe (`OficiosStyles.html`), adoção parcial: 60/97 arquivos usam `var(--navy)`, mas há 447 cores hex distintas, navy `#001f4d` literal 311x, 3.196 `style=""` (1.157 gerados dentro de strings JS, 2.039 na marcação), 1.269 `!important`, breakpoints de 600 a 1280px. Pior caso: Parque do China (17,1 por 100 linhas).
- **JavaScript do front**: praticamente ES5 (`var` 5.990; `let` 0, `const` 2; pelo parser só 9 template literals reais, 3 `async`, 1 arrow). Os 304 acentos graves que contei antes estavam em comentários e strings. 1.089 `onclick` inline, 957 `innerHTML`. Escape de HTML copiado em 42 arquivos (3 nomes), quase sempre como função local; colisão real só em 2 nomes na página principal (ver revisão). 330 diálogos nativos (`alert` 176, `confirm` 111, `prompt` 43) contra a regra do CLAUDE.md. `google.script.run`: 588 chamadas, 543 com handler de falha.
- **Contrato de retorno** do back-end em 3 formatos: `{ok:` 1.815, `{sucesso:` 139, `{status:` 28; `throw` em 479 pontos.
- **Dados**: 102 de 174 `.gs` acessam planilha direto; 302 `openById`; `PLANILHA_ID` 299 usos; 43 constantes `ABA_*`; só 2 módulos com *Repository*. 7 normalizadores globais de CPF no `.gs`, todos com a mesma lógica (`replace(/\D/g,'')`; 4 grafias de corpo, mesmo resultado). Validadores não foram comparados. 6 formatos de data.
- **Serviços**: e-mail por `MailApp` (43) + `GmailApp.sendEmail` (17) + rascunho (3), apesar de `EmailCore.gs`; PDF em 24 `.gs`, sem gerador único.
- **Funções globais duplicadas por nome: 0.** Duplicação existe na lógica, não no nome.
- **Estrutura**: 271 arquivos numa raiz plana; caixa inconsistente (`Aprovacaocadastro.html` x `AprovacaoCadastro.gs`); versões paralelas (`Eventos*V2.gs` x7, `ReciboDiversosNovo.html`); código de teste junto da produção (`Teste.gs`, `IA_TESTES.gs`, `Recibo_Testes.gs`, `TaxaNegocialSmokeTest.gs`, `DiagnosticoSISGEP.gs`).
- **Marca/organização fixas**: "SindEducação" 449x; `financeiro@`/`secretaria@sindeducacao.com` 111x — bloqueio de multi-organização.

## Elementos ocultos, incompletos e abandonados (item 13) — nada recomendado para exclusão

| Item | Evidência | Veredito |
|---|---|---|
| `.html` não carregados por nome: `BeneficiosAdmin`, `ComprovantesNF`, `Relatorios`, `Scripts_Dash` (93/97 carregados) | busca de `include()`/`createHtmlOutputFromFile`/`createTemplateFromFile` | **não confirmado** (passos 1–5 pendentes) |
| `.gs` sem nenhuma função referenciada: `DiagnosticoSISGEP`, `IA_TESTES`, `Recibo_Testes`, `TaxaNegocialSmokeTest`, `Teste`, `VoucherValidacao` | `inventario-arquivos.csv` | `VoucherValidacao.gs` tem `validarVoucherPublico`, de nome público: **provável rota por URL/portal, não confirmado**; demais são diagnóstico/teste |
| 271 funções sem referência por nome (21 diagnóstico, 21 setup/gatilho manual, 52 privadas, 177 outras; 198 públicas fora teste/diagnóstico) | `inventario-funcoes.csv` coluna `sem_referencia` | **não confirmado**: podem ser chamadas por URL, gatilho ou editor |
| TODO/FIXME | contagem inflada ("TODOS") | não medido com confiabilidade |

## Parecer final (item 19)

1. **Padrão único?** Não. Há um núcleo bom (Eventos V2, Taxa Negocial) e módulos antigos fora dele.
2. **HTML igual?** Não. 3. **CSS igual?** Não (68 arquivos com `<style>` próprio).
4. **Arquitetura JS consistente?** Estilo sim; organização não.
5. **Regras de negócio padronizadas?** Não (contratos de retorno, CPF, datas). 6. **Design System?** Sim, parcial. 7. **Biblioteca de componentes?** Parcial (`Helpers.html`, `.of-*`).
8. **Funções duplicadas?** Por nome 0; por lógica sim. 9. **Abandonados?** Candidatos listados, nenhum confirmado.
10. **Tecnologias incompatíveis?** Não: tudo Apps Script/HTML/JS (+ Firestore no Eventos).
11. **Módulos compartilham informações?** Não validado (0% de teste integrado medido).
12. **Segurança centralizada?** Parcial: 3+ mecanismos (`exigirModulo` 448 usos, `exigirSessao` 75, checagem por e-mail).
13. **Dados uniformes?** Não. Duplicidade de cadastros: não validável sem a base.
14. **Aceita novos módulos?** Sim se seguir o gabarito do Eventos V2; hoje por disciplina, não por estrutura.
15. **Novo programador?** Com dificuldade (raiz plana, caixa inconsistente), amenizada por cabeçalhos e `docs/`.
16–19, 22. Unificar tecnologia: não. Centralizar CSS e reorganizar HTML: sim. Refatorar JS: sim, gradual. Reconstruir: nada inteiro.
20. **Separar front/back?** Não agora. 21. **Banco profissional?** Não urgente; primeiro camada Repository.
23. **Reaproveitar:** `OficiosStyles.html`, `Helpers.html`, `EmailCore`, repositórios do Eventos V2 e Taxa Negocial, `AuditoriaCore`, suíte de testes.
24. **Impacto comercial:** alto — planilha única, marca fixa, telas divergentes, segurança não uniforme.
25. **Padrão oficial:** as 5 camadas do diagrama, cada uma só falando com a de baixo.

## Plano progressivo

1. **Segurança/isolamento**: C1 e C2 (um commit cada, com teste), triagem de C4, confirmar C6.
2. **Serviços compartilhados**: contrato de retorno único para código novo; um CPF/data/e-mail/PDF.
3. **Dados**: Repository + `PLANILHA_ID` por organização (Ofícios por último).
4. **Design System**: hex → `var(--*)`, 3 breakpoints, `toast`/modal no lugar de diálogo nativo, `esc()` único. Uma tela por commit.
5. **Estrutura**: pastas por módulo (checar clasp), aposentar `V2`/`Novo`, tirar testes da produção. Exclusões só pela REGRA Nº 1.
6. **Manual de engenharia** depois dos passos 2 e 4.

## Fora do escopo desta etapa (continua aberto)

Teste funcional integrado (instituição → guia → conciliação), duplicidade de cadastros na base real, confiabilidade das 18 automações, comparação de cabeçalho/rodapé dos documentos gerados, e confirmação dos candidatos da seção de abandonados.

## Revisão da própria análise (02/12/2026)

Cada achado crítico foi reconferido por mais de um método (regex, parser acorn sobre o AST, git/leitura direta). O que não se sustentou foi corrigido acima ou rebaixado aqui.

| Afirmação anterior | Reconferência | Veredito |
|---|---|---|
| 2.521 funções globais, 975 públicas | regex e AST (acorn, 174/174 `.gs` parseados) coincidem; a medição do projeto também dá 975 | **confirmado por 3 métodos** |
| Nenhuma função global duplicada por nome | AST: 0; var/const global colidindo com função: 0 | **confirmado** |
| "Funções duplicadas no HTML" (156 nomes) | meu regex pegou funções locais de IIFE. Com AST e só o escopo global: 73 arquivos entram na página principal; **2 colisões reais** (`escapeHtml` em `Scripts_Recibos`/`Helpers`; `esc` em `CobrancaAdmin`/`CompassoInscricoes`), com corpo diferente: o último a carregar vence. | **rebaixado**: risco real, pequeno |
| 282 funções públicas sem sinal de auth | meu regex contava `tokenSessao` como parâmetro. Pelo AST, com lista fixa de guardas e fecho transitivo: 313 sem guarda; medição do projeto: 204. Os três números dependem da definição de "guarda". | **sem número firme**: faixa 204-313, a lista de guardas precisa ser definida e revisada à mão |
| C1 (ID de produção no código) | grep, parser (literal string em 174 `.gs`) e `git grep` dão os mesmos 8 pontos (3 em `SistemaConfig.gs`, legítimos, e as 4 linhas fora dele, `Teste.gs` com 2); `git blame` dá a origem. Severidade condicional. | **confirmado por 3 métodos; condicional** |
| Diálogos nativos 176/111/43 | parser, chamadas reais: 168/104/45 (2 scripts não parseiam; `onclick="alert()"` em atributo não entra). Ordem de grandeza igual. | **confirmado, valor aproximado (~170/105/45)** |
| `!important` 1.269, cores hex 447, `onclick` | `!important` e hex iguais em 2 métodos; `onclick` 1.047 a 1.089 conforme o critério | **confirmado** |
| (novo) 4 constantes globais definidas em 2 arquivos | `Oficios.gs:16-22` e `SistemaConfig.gs:609-616` definem `PASTA_OFICIOS_ID`, `..._DESFILIACAO_ID`, `..._TAXA_NEGOCIAL_ID` e `LIMITE_ASSOCIADOS`. Os literais de `Oficios.gs` são iguais aos IDs de produção de `PASTAS`; quem vale depende da ordem de carga do Apps Script, que o repositório não fixa (sem `filePushOrder`). Em homologação, `Despesas.gs:831` e `Juridico.gs:165` usam `PASTA_OFICIOS_ID` como pasta-mãe e podem criar "Despesas"/"Juridico" dentro da pasta de produção. Nenhum teste cita `PASTA_OFICIOS_ID`. | **confirmado no código; efeito não testado; toca Ofícios (em uso)** |
| 11 normalizadores de CPF | AST: 7 globais, lógica idêntica | **rebaixado**: duplicação, não divergência |
| 3.196 estilos inline | 1.157 estão dentro de strings JS | **qualificado** |
| ES5 uniforme | revisão intermediária disse "304 template literals": **erro meu** (eram crases em comentário/string). Pelo parser: 9 template literals reais em 105 scripts. `.gs` usa `let/const` 1.837x e `var` 10.723x | **confirmado no HTML (ES5), `.gs` é misto** |
| 17 módulos testados | Oftalmologia e Visitas: 0 funções citadas em teste | **corrigido** |
| Matriz: Dados "Parcial" para Eventos e Financeiro | esse rótulo foi atribuído por mim, sem medida. Financeiro tem 114 acessos diretos a planilha | **retratado**: tratar ambos como "Não padronizado" na coluna Dados |

Limites que continuam: 2 scripts HTML (`EventosIngressoTemplate`, `PortalAssociado`) não parseiam no acorn (provável scriptlet dentro do script; `t46` os aceita); o agrupamento por módulo é por prefixo de nome e "Núcleo/Infra/Config" é um balde grande; as notas da matriz usam limiares escolhidos por mim.

### Quantas vezes cada número foi conferido (honesto)

- **3 métodos:** 975 públicas; ID de produção no código (8 pontos); `!important` e cores hex (2 métodos iguais + recontagem).
- **2 métodos:** 2.521 funções globais; 0 duplicadas por nome; colisões de função no HTML; constantes de pasta definidas em dois arquivos; diálogos nativos; ES5.
- **1 método só (não confirmado de forma independente):** 7 normalizadores de CPF iguais; 1.157 estilos em strings JS; 15 de 17 módulos com teste; contagens de integração (DriveApp, LockService etc.); 1.014 `Logger.log`; contratos de retorno (`{ok:` etc.); 102 `.gs` com acesso direto a planilha; 24 `.gs` com PDF; contagem de gatilhos.
- **Sem número firme:** funções públicas sem guarda (204, 282 e 313 conforme a definição).


## Revisão 2 — validação dos instrumentos (02/12/2026)

**Causa dos erros das rodadas anteriores:** reportei o resultado de cada instrumento sem validá-lo contra leitura manual. A partir daqui cada métrica tem definição, instrumento e taxa de acerto medida contra amostra lida.

### Exposição de funções públicas (o instrumento mais problemático)

| Instrumento | O que mede | Falha comprovada |
|---|---|---|
| A. regex (1ª rodada) | texto "tokenSessao"/"exigir" no corpo | contava parâmetro como proteção |
| B. AST, alcança leitura de identidade (2ª rodada) | caminho de chamadas até `getSessaoUsuario`/`getActiveUser` | falso "guardada": `excluirComprovante`, `marcarGuiaComoPaga`, `cancelarGuiaPagamento`, `processarFilaEnvioOficios` só **registram quem fez** (`lixeiraQuem_`, histórico, log), não barram |
| C. AST estrito (gate = lê identidade **e lança erro**, com fecho) | proteção que recusa | 88,9% de concordância com o teste de comportamento (B tinha 86,3%) |
| D. teste do projeto (`t6-exposicao.js`) | chama a função **sem argumento**; protegida só se `{ok:false, mensagem}` ou erro citando sessão | falso "exposta": `cadastrarReceita`/`excluirReceita` recusam com "Sessão inválida" no formato `{erro:true, mensagem}`, que ele não reconhece; guardas que ficam depois da validação de argumento (`beneficiosPrepararLinkInteresse`, `pcHospedesPrepararLink`) nunca são exercitadas; sem dado no emulador a função devolve vazio e conta como inconclusiva (`exportarAuditoriaRelatorio`) |
| E. leitura manual | o que a função faz | verdade de referência; só cobre o que li |

Leitura integral das 38 funções que o front chama e o instrumento B dizia "sem guarda": **29 são públicas por desenho** (login, recuperação de senha, links com token, portais Bingo/Compasso/Voucher/Parque do China/Oftalmologia/Fichas, consulta de CEP), protegidas por token de link ou sem necessidade de proteção; **9 são suspeitas reais**, sem nenhuma checagem de identidade: `atualizarStatusMensalidadePorLinha` (grava), `enviarCobracasMensalidade` (envia e-mail), `processarRelatorioMensalidade`, `listarMensalidadeStatus`, `obterDashboardPendencias`, `obterResumoRelatorios`, `exportarControleGeralRelatorio`, `exportarAuditoriaRelatorio`, `finClassificarHibridoIA`. Oito já constam na lista do projeto (teto "aceito conscientemente"); `exportarAuditoriaRelatorio` não. Nada disso é testável sem saber como o app está publicado (C6): com acesso restrito ao dono, a porta é o login do Google; com acesso aberto, qualquer visitante chama.

Outros achados da leitura:
- `obterResumoReceitas`: a guarda existe, mas o `catch` devolve `{0,0}`; **a recusa aparece como "0 receitas"**. Mesmo padrão de falha silenciosa da REGRA Nº 0.
- `chamarClaude_SISGEP` (API paga) é protegida por `eiaAcessoAutorizado_` **ou** sessão; como `eiaAcessoAutorizado_` devolve `true` quando `usuarioAutorizado` não existe (C2), a falha daquela função abriria também o proxy da API paga. O comentário do código registra que isso já foi um furo corrigido antes.
- `utils_diagnosticarModuloOficios` devolve o diagnóstico interno (ambiente, contagens de funções) sem sessão.
- `firebase/firestore.rules`: nega tudo por padrão e abre só `get` de uma rodada pública do Bingo. Correto.

### Automações (18 handlers, lidos um a um)

- **`verificarEEnviarLembretesGuias` não existe como função.** `instalarTriggerLembretesGuias` (pública) agenda um gatilho diário para esse nome; só aparece como string (`GuiasPagamento.gs:2496-2513`, arquivo legado). Se esse gatilho estiver instalado em produção, falha todo dia em silêncio. Se está instalado: **não verificado**.
- Apenas 1 dos 18 usa `LockService` (`processarFilaEnvioOficios`). Os outros 17 não têm trava contra execução sobreposta; os de 15 min e 2 h enviam e-mail. Risco de duplicidade **não testado**.
- 5 dos 18 handlers aparecem em algum teste; 13 não.
- `executarLoteTaxaAssistencialAgendado` é gatilho de disparo único (`after(horas)`), não periódico.

### Codificação corrompida (mojibake)

2 arquivos de 271: `SistemaConfig.gs` (1.926 ocorrências, 30 linhas fora de comentário, incluindo `SISTEMA_NOME` = "GestÃ£o de Processos do SindEducaÃ§Ã£o-ES", devolvido em `sistema.nome`, e mensagens como "Acesso nÃ£o autorizado...") e `OficiosScripts.html` (1 linha). Onde o nome aparece na tela: não verificado.

### O que continua com um só método (não confirmado)

Acesso direto a planilha (102 `.gs`), contratos de retorno, integrações, 24 `.gs` com PDF, formatos de data, comparação de validadores de CPF, módulos sem teste (Oftalmologia, Visitas).


## Revisão 3 — camadas de Dados e de Serviços (02/12/2026)

Método: cada métrica tem definição, instrumento (AST com acorn, em `instrumentos/`), **validação por leitura de amostra** e só então resultado. Os instrumentos foram conferidos contra uma contagem independente por tokens do código (sem comentários): `getSheetByName` 365 = 365, `sendEmail` 54 = 54, `setProperty` 60 = 60, `formatDate` 232 = 232, `fetch` 30 = 30; `openById` 294 de 301 (7 estão fora de função).

### Números anteriores corrigidos por esta rodada

| Antes | Agora (instrumento validado) |
|---|---|
| 102 `.gs` com acesso direto a planilha | **98 de 174 arquivos; 350 de 2.521 funções (14%)** |
| `PLANILHA_ID` 299 usos (apresentado como problema) | 249 de 308 pontos de abertura passam por **um único caminho** (`PLANILHA_ID` resolvido por ambiente): é um ponto de troca, não dispersão. O limite comercial é ser um singleton (uma organização). |
| e-mail: 43 + 17 + 3 | **54 chamadas `sendEmail` no código real** (o resto eram menções em comentário): 52 funções enviam direto e 17 chamam o gateway `enviarEmailSISGEP_` |
| 24 `.gs` gerando PDF | **15 funções em 12 arquivos** (14 chamadas `getAs`, todas PDF). Há 2 construtores compartilhados (`gerarPDFUniversal_`, 3 chamadores de Ofícios/Financeiro; `oficios_converterHtmlParaPdf_`, Ofícios/Parque do China) |
| "teste da política HML nunca roda" (afirmei por engano numa conferência) | roda no CI, no workflow `validate-documentos-hml.yml`; **não** roda no `npm test` (nome fora do filtro `t\d+`) |

### Dados

- **Posse das abas:** 86 abas resolvidas (91% das 365 referências; o resto é parâmetro/dinâmico). **77 são tocadas por um só módulo**, 5 por dois, 4 por três ou mais (`Escolas`, `Associados`, `Controle`, `CONFIG`). Predomina leitura entre módulos.
- **Escritas entre módulos verificadas por leitura:** `Reservaparquechina.gs:1555` (`pcAtualizarRegistroOficioAutorizacao_`) grava na aba `Controle`, o registro de ofícios; `Sindicalizacaoadmin.gs:872` (`prepararAbaAssociadosParaSindicalizacao`) **acrescenta colunas** na aba `Associados`, que é compartilhada. O critério automático "escrita quase certa" acertou 2 de 3 (`prepararFilaTaxaAssistencial` só lê `Escolas`).
- **Mapa central de nomes de aba** (`getNomeAba`) cobre **6** das 86 abas; as demais vêm de constantes `ABA_*` ou literais.
- **Três maneiras de escolher o ambiente da planilha:** `getPlanilhaId()` (central), resolução própria em `AgendOftalm.gs:26` (`getPlanilhaOftalmoId_`) e **planilha de Contatos com ID único para os dois ambientes** (`getPlanilhasConfig_().CONTATOS`, sem variante de homologação; `AmbienteRecursos.gs` não a cobre). O que há na planilha de Contatos e se a homologação a escreve: não verificado.
- **Planilha dona dos associados:** Sindicalização usa `planilhaSisgep_()` (a mesma planilha principal). Fonte única confirmada por leitura; a duplicidade de cadastros na base continua não validável.

### Serviços

- **Contrato front/back:** 546 chamadas do front; 323 analisáveis (servidor devolve objeto literal e o handler lê o resultado). 221 são `ok`/`ok`, 27 `sucesso`/`sucesso`, 16 `ok+erro`, 14 `erro`/`erro`: consistentes. O instrumento acusou 6 desencontros: **5 eram falso positivo** (Visitas usa o auxiliar `vadOk`, que aceita `sucesso` e `ok`) e **1 é defeito real**: `FichasSindicaisAdmin.html:1061` só reage a `r.ok === false`, mas `reenviarOficio` falha com `{erro:true, mensagem}` (13 caminhos); **a falha de reenvio aparece como "Ofício reenviado"**. A tela principal de Ofícios (`OficiosScripts.html:4021`) trata certo (`!r.erro`). Verificado por leitura dos dois lados; o comportamento no navegador não foi executado, e os testes (t134, t144) conferem que a tela chama a função (por regex no fonte) mas não exercitam o tratamento da falha.
- **E-mail em homologação:** a política de bloqueio existe **só em `EmailOficios.gs`** (decisão documentada em `docs/HML_DOCUMENTOS_EMAIL_TESTE.md`) e o teste dela confere **texto do fonte**, não comportamento. Dos 52 envios diretos, **38 não têm teste de ambiente na cadeia de chamadas** (Financeiro 10, Voucher/Benefícios 8, Parque do China 7, Recibos 5, outros 8). Os 3 que li mandam para endereço vindo de payload ou de planilha. Se a planilha de homologação tem endereços reais: não verificado.
- **Trilha de auditoria:** 208 funções públicas gravam direto (planilha, Drive ou e-mail); **59 (28%) chegam a um sumidouro de auditoria, 149 não, e 79 dessas são chamadas por tela**. Instrumento validado em ambos os sentidos: pegou `incAvancar` e `cadastrarEscola` (auditam, via `auditar_`) e `acessoDefinirModulos` registra só em `Logger.log` (log de execução, sem trilha durável). A lista de 19 sumidouros tem 2 itens duvidosos (`protegerLogSistema_`, `exportarAuditoriaLog`), então o 28% é levemente otimista.
- **Concorrência:** 97 funções gravam usando `getLastRow`; 60 sem trava; destas, só **6 derivam posição ou número da última linha** (`salvarColaboradorRH`, `salvarEventoAgenda`, `salvarRubricaRH`, `alternarRubricaRH`, `alternarRubricaFixaColaboradorRH`, `verbAlternarDiretor`). Verificadas 2: `salvarColaboradorRH` calcula `novaLinha = getLastRow() + 1` sem trava (risco de sobrescrita em salvamento simultâneo); `salvarEventoAgenda` usa `appendRow` (falso positivo). Efeito real não testado.
- **Configuração obrigatória à mão:** 25 propriedades do script são lidas e nunca escritas pelo código, entre elas `SISGEP_AMBIENTE`, `PLANILHA_ID`, `ANTHROPIC_API_KEY`, `DATAJUD_API_KEY`, `FIREBASE_WEB_CONFIG`, `EMAIL_SECRETARIA_SINDICALIZACAO` e 12 de `COMPASSO_*`; mais 42 leituras com chave dinâmica. Se existe documento que as liste: não verificado.

### Ainda sem validar (um método só, ou não medido)

Padronização de data/competência por valor armazenado, validadores de CPF e CNPJ (comparação de corpo), duplicidade de cadastros, cabeçalho/rodapé dos documentos gerados, e se os módulos de Eventos acessam planilha por fora do repositório.
