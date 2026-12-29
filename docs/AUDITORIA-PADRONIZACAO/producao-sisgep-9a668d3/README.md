# Auditoria do sistema ATUAL — `producao/sisgep` @ `9a668d3` (02/12/2026)

> **Atualização (02/12/2026):** a produção foi promovida para o commit da homologação (`07a171f`); os dois ramos estão idênticos e só 5 arquivos (Voucher e um teste) diferem do `9a668d3` auditado, nenhum ligado aos achados. As correções abaixo (§10) foram feitas **sobre a homologação**.
>
> **Base auditada:** branch `producao/sisgep`, commit `9a668d3` ("ingressos: 'Marcar como enviado'…", 02/12/2026).
> É a linha que vai para a produção. A `integracao/sisgep-homologacao` (homologação) difere dela em 4 arquivos.
> O relatório anterior descrevia a `main` de setembro e foi marcado como substituído.
> Etapa de diagnóstico: nenhum arquivo do sistema foi alterado.

## 1. Escopo e método

| | |
|---|---|
| Arquivos | 224 `.gs` (111.921 linhas) + 109 `.html` (81.737 linhas) = **333** |
| Funções globais | **3.237** (1.140 públicas) |
| Gatilhos | 20 handlers |
| Testes | 328 arquivos `tN-*.js` |
| Suíte da base pura | **verde**: 326 arquivos, 10.723 asserções (§8) |

Cada métrica tem definição, instrumento (parser acorn sobre o AST, em `../instrumentos/`) e **validação**:
- os totais do parser batem com a contagem independente por tokens do código real: `getSheetByName` 434=434, `setProperty` 84=84, `formatDate` 301=301, `fetch` 26=26; `openById` 350 de 357 e `sendEmail` 44 de 45 (a diferença são chamadas fora de função); os 224 `.gs` parseiam;
- o instrumento de guarda concorda **89,1%** com o comportamento medido pelo teste de exposição do próprio projeto (`t6`), e as discordâncias foram lidas à mão.

## 2. O que foi PROVADO POR EXECUÇÃO nesta base

Executado no emulador, como **visitante anônimo** (e-mail do Google vazio, sem token):

| # | Função | Resultado |
|---|---|---|
| 1 | `gerarDiagnosticoSISGEP()` | devolve o retrato do sistema **contendo o token da sessão de um usuário comum** (propriedades `SESSAO_SISGEP_<token>`). Com o token se age como a pessoa. |
| 2 | `gerarNumeroReciboSeguro()` | devolveu `"REC-042/2026"` e o contador oficial `SEQ_RECIBO` foi de **41 para 42**: qualquer chamada anônima queima um número da numeração oficial de recibos. |
| 3 | `buscarContatos()`, `obterDashboardContatos()`, `organizarListasWhatsApp()` | respondem sem credencial (as 12 funções de `contatos.gs` não têm guarda). |
| 4 | `pingSISGEP`, `diagnosticoLatenciaSISGEP`, `diagnosticoCaminhosSISGEP`, `diagnosticoFilaOficiosSISGEP` | devolvem estado operacional (latências, gatilho da fila instalado ou não, cota de e-mail restante, um endereço de e-mail) sem credencial. Não vaza token. |

A gravidade real de 1 a 4 depende de como o app está publicado (acesso restrito ao dono ou aberto), o que **não é verificável a partir do repositório**.

**Lidas, não executadas até o fim**, públicas e sem nenhuma guarda: `copiarUsuariosParaHomologacao` (copia a tabela de usuários de produção para outra planilha; o emulador não implementa `Sheet.copyTo`), `gerarMatriculasEmLote`, `gerarPDFFichaSindicalizacao`, `registrarOuAtualizarCadastroVoucher`, `importarHistoricoParqueChina`.

## 3. Exposição de funções públicas (1.140)

| Medição | Resultado |
|---|---|
| Teste do projeto (`t6`, chama sem token) | **861 protegidas · 189 expostas · 90 inconclusivas**; teto registrado 189 (em setembro era 204). 66 das 189 gravam. |
| Instrumento estático estrito (gate = lê identidade **e** lança erro) | 849 de 1.140 guardadas. 178 expostas sem gate (concordam), 113 sem gate que o projeto não lista como expostas. |
| Dessas 113, as que gravam, enviam e-mail ou geram arquivo | **19**; lidas à mão: ~10 são públicas por desenho (login, upload por token, formulário de hóspede); `presidencia_gerar/cancelar` têm guarda própria (`presAcesso_`); sobram as de §2 |

**Limites dos dois instrumentos** (por isso nenhum número é "o" número): o do projeto chama sem argumento (guarda depois de validação de argumento não é exercitada) e conta como inconclusiva a função que falha no emulador (foi assim que `gerarDiagnosticoSISGEP` ficou fora da lista de expostas); o meu não reconhece guardas próprias.

## 4. Código novo (51 `.gs` que a `main` não tinha)

Muito mais protegido: **22 de 166** públicas sem gate reconhecido (≈13%). Das 22: 8 são a Presidência (token de 20+ caracteres em hash, bloqueio por tentativas, `presDonoNoEditor_` para o que só o dono roda), 2 reparos só rodam para o dono no editor (`ofrReparoDonoNoEditor_`), o robô dos comprovantes só aceita o gatilho dele (`triggerUid`), e 4 são os diagnósticos expostos de §2. **O módulo da Presidência é o padrão a seguir.** Contra: o bloqueio global (30 falhas = 10 min) pode ser provocado por qualquer um para travar a Presidência (negação de serviço, baixa).

## 5. Os achados anteriores, reconferidos NESTA base

| Achado | Situação na `producao/sisgep` |
|---|---|
| ID da planilha de produção escrito fora de `SistemaConfig.gs` | **continua**: 5 ocorrências em 4 arquivos (`CentralEmailIA.gs:1334`, `DiagnosticoSISGEP.gs:2`, `Reservaparquechina.gs:1965`, `Teste.gs:3,13`) |
| `gerarDiagnosticoSISGEP` sem guarda | **continua** e vaza token (§2) |
| Fichas: falha de reenvio aparece como "reenviado" (`FichasSindicaisAdmin.html`, `r.ok===false`) | **continua** (linha 1051); o desencontro tela×servidor aparece nos mesmos 6 pontos, 5 são falso positivo de Visitas |
| `contatos.gs`: 12 públicas sem guarda, planilha única nos 2 ambientes | **continua**; nenhum arquivo nem tela usa `contatos.gs` nem a planilha `1IT02…` |
| Gatilho de `verificarEEnviarLembretesGuias` aponta para função inexistente | **continua** |
| E-mail direto sem teste de ambiente | 31 de 43 funções (eram 38 de 52); só os Ofícios têm política de homologação |
| Trilha de auditoria nas funções que gravam | 62 de 230 (27%) |
| Gravação com `getLastRow` sem trava | 63 de 105; só 1 dos 20 gatilhos usa `LockService` no corpo |
| Texto corrompido | `SistemaConfig.gs` (1.926 ocorrências, 30 linhas de código) e `OficiosScripts.html` (1) |

## 6. Mudanças relevantes desde setembro

- **Oftalmologia foi removida** (`AgendOftalm.gs` e 3 `.html` apagados).
- Exposição medida caiu de 204 para 189; automações cobertas por teste de 5 para 8 dos 20 gatilhos.
- **Comunicação:** o módulo tem um item, **Caixa de E-mails** (`CaixaSecretariaUI`), o "Painel do Dia" não existe na produção. Em **Financeiro** existe **"Comunicação da Taxa Negocial"** (envio de e-mail às escolas, escalonado pela cota). Nenhuma tela oculta: as 47 entradas do mapa de módulos têm botão ou atalho, os 40 painéis são apontados; a única regra de ocultação é por permissão, módulo inteiro.

## 7. Tamanho do projeto — ⚠️ CORRIGIDO EM 03/12/2026: NÃO é risco

> **Esta seção estava errada.** Eu medi o **fonte** (9,87 MB, folga de 418 bytes). O que vai ao Apps Script é o **pacote enxuto** que o deploy gera desde 24/11 (`scripts/enxugar-para-deploy.js`: sem comentário e sem indentação, árvore sintática idêntica): **7,6 MB, com ~2,27 MB de folga** (t45, commit `8562960`). O texto abaixo fica só como histórico do meu erro.

### (histórico, incorreto) Risco operacional: tamanho do projeto

O `t45` mede o tamanho do que o `clasp push` envia. Na base pura a **folga é de 418 bytes** (9.875.582 bytes). Qualquer acréscimo de código ou comentário quebra o teste ("NÃO PUBLIQUE: o clasp push falha"). Além disso o `.claspignore` exclui `tests/**` e `leitor-secretaria/**`, mas **não `docs/**`**: os 6 `docs/mock-*.html` (66 KB) só ficam fora se a regra `!*.html` não valer em subpasta, o que o próprio arquivo admite "variar por versão de clasp"; o `t45` só conta a raiz. **Não confirmado** se são enviados. Candidato a liberar espaço, com a verificação de 5 passos da REGRA Nº 1 ainda por fazer: `ComprovantesNF.html` (72 KB, cópia de `Comprovantes.gs` num `.html`).

## 8. Suíte de testes da base pura

**Verde: 326 arquivos, 10.723 asserções, nenhuma falha** (executada em 02/12/2026 sobre `9a668d3`, sem nenhuma mudança minha). O `t45` (tamanho do projeto) passa com folga de 418 bytes. Numa rodada com as minhas correções aplicadas, o único arquivo vermelho foi o `t45` (+7.331 bytes das correções).

## 9. O que NÃO foi refeito nesta base (continua aberto)

Matriz de padronização por módulo; posse das abas e escritas entre módulos; produção de PDF; propriedades do script lidas e nunca escritas; padronização de dados (datas, CPF/CNPJ); duplicidade de cadastros (depende da base real); teste de fluxo integrado entre módulos; leitura integral dos 72 arquivos novos (só exposição e guardas); configuração real de publicação do app (acesso restrito ou aberto).

## 10. Correções aplicadas na homologação (`07a171f` + estas mudanças)

Cada uma com teste que **falha na base original e passa depois** (t149 a t153). Folga de tamanho: 418 → **428 bytes** (**−10 bytes** líquidos: o projeto fica menor que o que está no ar; remover os IDs escritos no código compensou o custo da proteção). A suíte inteira da homologação com as correções, **antes** da reversão do Recibo abaixo, foi verde (333 arquivos, 10.845 asserções).

| Achado | Correção |
|---|---|
| `gerarDiagnosticoSISGEP` devolvia token de sessão | exige administrador (ou o dono no editor); oculta propriedade com token no nome (t151) |
| `gerarNumeroReciboSeguro` / `gerarPDFRecibo` queimam número de recibo | **NÃO aplicada**: tornar privadas edita funções do Recibo que funcionam (REGRA Nº -3); foi feita e testada, e revertida. Aguarda o "sim" do usuário |
| 4 arquivos abriam a planilha de produção em homologação | usam `planilhaSisgep_()`; t150 vigia o repositório |
| `contatos.gs`: 12 públicas sem guarda, uma gravou contato | viram privadas; bloqueio em homologação (t152, t153) |
| Fichas mostravam "reenviado" na falha | trata `erro` e resposta vazia (t149) |

Não corrigido (Recibo acima, e a lista no item 137 do `PENDENTE-VERIFICACAO.md`): as 5 funções públicas sem guarda lidas mas não executadas até o fim, os 4 diagnósticos expostos, o gatilho de lembretes quebrado, o e-mail sem política de homologação, a trilha de auditoria, o texto corrompido e o limite de tamanho.
