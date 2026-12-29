# PENDÊNCIAS DE DECISÃO E DE TRABALHO (guardadas a pedido do usuário)

> Diferente de `PENDENTE-VERIFICACAO.md` (que é "entregue e não testado"), aqui fica o que **ainda não foi feito** por
> falta do "sim" do usuário ou por ser etapa futura. Reler no começo da sessão e cobrar com uma linha, sem insistir.
> Item só sai daqui quando o usuário disser que foi feito ou descartado.

## 1. Simplificação das telas de Voucher (guardada em 09/12/2026)

Auditoria feita por leitura de código (nada executado). Desenho: `docs/mock-voucher-simplificacao.png`.

Redundâncias confirmadas: (a) "Gerar Comprovante" gera o MESMO PDF do certificado (`VoucherPdf.gs`: só PRÉVIA é diferenciada);
(b) dois caminhos de emissão (modal Ver/Ações e prévia do documento) chamando a mesma função do servidor — o da prévia travou
em produção em 07/12; (c) "enviar emitidos" existe na aba 2 e na Caixa (mesmas funções `voucherPedidosEmitidos`/`EnviarEmitidos`);
(d) quatro portas de envio (aba 2, Caixa, individual, lote).
Possíveis: Corrigir período × Editar (período é editável em `VoucherEdicao.gs`); três telas de mensagem ao associado.
Lacuna: sem tela da lixeira (`voucherListarLixeira`/`voucherRestaurarDaLixeira` sem chamador). Duplicação no servidor:
`VoucherSolicitacao.gs` (portal) × `VoucherNovaSolicitacao.gs` (admin) com regras divergentes (área do curso).

Proposta (NADA implementado): abas Entrada · Solicitações · Lixeira(nova); um diálogo único por voucher; um só botão Enviar
(responde no e-mail do pedido se veio por e-mail, senão e-mail novo); sai Comprovante, 2º caminho de emissão, "enviar emitidos"
duplicado, aba "2 · Emitidos" (vira filtro) e o diálogo de Corrigir período. Fica: lotes, Nova solicitação, Editar, Portal.
Ordem sugerida: Comprovante → um caminho de emissão → onde mora o "enviar emitidos" → Lixeira → unificar regra portal/admin.
**Decisões do usuário em aberto:** manter ou tirar o Comprovante; envio só na aba Solicitações ou só na Caixa; ir por etapas na
homologação (Lixeira + botão único de Enviar primeiro). Antes de qualquer etapa: mockup e "sim" (REGRAS 0.5 e -3). Não medido: uso real dos lotes.

## 2. Lista de vouchers abre com o último emitido e se atualiza sozinha
Desenho enviado em 08/12/2026 (`mock-lista`). Ordem padrão = emissão mais recente; recarrega após gerar/enviar; atualização a cada
60 s sem perder filtros; "Atualizado às HH:MM". Aguarda "sim". Pendentes/aprovadas ficam depois das emitidas em "Todos" (aviso dado).

## 3. Voucher — regra de área/percentual (aguardam "sim", funções vivas)
- Acrescentar "gerenciais" (e termos parecidos) à lista de Humanas em `voucherAreaDoCurso_` (`Voucher.gs`).
- Fazer a edição recalcular o percentual quando muda área ou modalidade (`VoucherEdicao.gs`), com o valor à vista.
- Data de nascimento do dependente obrigatória / sem herdar do 1º (`nvSalvar`).

## 4. Outros itens abertos
- Caixa de exceção da trava de duplicidade: formatar a data (hoje sai `Thu Nov 19 2026 05:00:00 GMT-0300…`) — aguarda "sim".
- Identidade do SISGEP: login já na homologação (hexágono); próximos: ícone da aba e menu lateral (homologação primeiro). Logos do SindEducação ficam.
- Confirmar que a BOLSA-2026-000100 gerou certa pelo modal Ver/Ações; envio real com assunto/anexo nominais.
- "Suspender acesso rápido": Marcélia e Josimar foram inativados? Lista de Usuários em produção ainda "Carregando…" (causa não achada).
- Evento `evQuadroCarregou` em EventosAdmin.html (Eventos não está em operação; não mexido).
