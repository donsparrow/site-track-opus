# Cartão "Executado × pago" na obra

## O que muda para quem usa

- **Diretor e Admin Geral** — na tela da obra, no topo da aba Financeiro, aparece o cartão "Executado × pago" com as duas barras, a linha de conferência, os avisos e o botão "Configurar".
- **Síndico e cliente** — no Painel da Obra, logo depois do cartão de Pagamentos, aparece o mesmo cartão em versão resumida, somente quando o diretor ligar "Mostrar executado × pago ao cliente". Sem liberação, nada aparece (nem mensagem de vazio).
- **Funcionário** — nunca vê o cartão e nenhuma consulta é feita para ele.
- Nada no Financeiro é travado ou validado; os avisos são só informativos.

## O cartão

```text
Executado × pago                 [Visível ao cliente]  [Configurar]
Posição em 11/12/2026
Executado R$ 7.190,00 acima do pago
Total com aditivos R$ 101.250,00

Executado  [██████ cinza ██ azul          ]      R$ 61.690,00
           Contrato 57% · R$ 52.440 | Aditivos · R$ 9.250
Pago       [█████ verde                   ]      R$ 54.500,00
           4 de 11 parcelas pagas

[ observação técnica em caixa amarela suave ]

Contrato + aditivos | Lançado no Financeiro | Recebido | Ainda não lançado
(avisos informativos)
```

- Resumo: "Executado R$ X acima do pago", "Pago R$ X acima do executado" ou "Executado e pago equivalentes".
- As barras usam o total com aditivos como escala (limitadas a 100% da largura).
- Só no modo diretor: selo "Visível ao cliente"/"Oculto do cliente", linha de conferência, avisos e "Configurar". Os valores respeitam o botão de ocultar valores já existente.
- Diretor sem valor do contrato: no lugar das barras, "Informe o valor do contrato para ver o comparativo" + botão Configurar.
- Avisos: "Lançado no Financeiro acima do contrato + aditivos"; "Aditivo sem valor informado: <descrição>"; "Há atividades de aditivo sem vínculo; não entram no executado".
- "Ainda não lançado" = total com aditivos − lançado, nunca menor que zero.

## A janela "Configurar" (só diretor)

- Valor do contrato em R$, com máscara de moeda brasileira.
- Lista dos aditivos da obra, cada um com seu campo de valor em R$.
- Chave "Mostrar executado × pago ao cliente" (desligada por padrão).
- Observação técnica (até 1000 caracteres) com a dica "Visível ao cliente quando o comparativo estiver liberado".
- Salvar grava o contrato e os valores dos aditivos; aditivo com o campo apagado tem o valor removido.

## Passos

1. `src/features/fisico-financeiro/calc.ts` + `calc.test.ts` — `calcularExecutadoPago`, função pura que usa `calcularProgressoGlobal` de `src/lib/prazoObra.ts` sem repetir a fórmula. Teste obrigatório: contrato 92.000 a 57%, aditivo 9.250 a 100%, pago 54.500 → executado 61.690, total 101.250, diferença +7.190. Mais testes: aditivo sem valor (conta 0 e entra em `aditivosSemValor`), atividades sem vínculo, total zero sem divisão por zero.
2. `src/features/fisico-financeiro/moeda.ts` + teste — digitar/ler valores em R$ (o projeto ainda não tem máscara de moeda).
3. `src/features/fisico-financeiro/queryKeys.ts` e `hooks/useFisicoFinanceiro.ts` — leitura e gravação.
4. `components/ExecutadoPagoCard.tsx` e `components/ConfigurarFisicoFinanceiroDialog.tsx`.
5. Integração: uma linha no topo da aba Financeiro em `src/pages/ObraDetail.tsx` e uma linha depois do `PagamentosCard` em `PainelObraCliente.tsx`, com a condição de não ser funcionário (independente de `exibir_pagamentos_cliente`).
6. Em `src/pages/ObraDetail.tsx`, na aba Financeiro, trocar apenas o texto do rótulo "Total Contrato" por "Total lançado" — sem alterar cálculo, variável nem layout.
7. Conferência: testes, compilação e a tela em 375, 768 e 1280 px, como diretor e como síndico/cliente.

## Detalhes técnicos

- **Leitura**: `supabase.rpc('fisico_financeiro_obra', { _obra_id })` nos dois modos; resultado vazio → `null` e o cartão não renderiza. O modo cliente nunca lê `obra_fisico_financeiro` nem `obra_aditivo_valores` diretamente.
- **Atividades e aditivos**: os hooks do Cronograma não servem aqui — usam `select('*')` (contra a regra de colunas explícitas) e `useCronograma` cria o cronograma quando quem abre pode editar. Conferi no banco que síndico e cliente já leem `cronograma`, `cronograma_atividades` e `obra_aditivos` das obras a que têm acesso. Então o hook faz selects próprios, em paralelo com a rpc: `cronograma_atividades` (id, peso, percentual_concluido, tipo_atividade, aditivo_id) filtrando pela obra via `cronograma!inner(obra_id)`, `obra_aditivos` (id, descricao, dias_adicionais) e `obras` (prazo_contratual_dias). Nenhum hook existente é alterado.
- **Chaves**: `['fisico-financeiro', obraId, user.id, role]`, definidas em um só lugar; skeleton só no primeiro carregamento.
- **Gravação**: busca `obras.empresa_id` e envia esse valor em todo upsert (`obra_fisico_financeiro` com onConflict `obra_id`; `obra_aditivo_valores` com onConflict `aditivo_id`), nunca nulo; delete para aditivo com campo vazio; ao final invalida só a chave do comparativo. As gravações não são uma transação única: se uma etapa falhar, mostra erro e recarrega o cartão para refletir o que foi salvo.
- **Cálculo**: `executadoContrato = contrato% × valor_contrato`; por aditivo `progresso% × valor`; percentuais de executado e pago sobre o total com 1 casa decimal. `prazoContratual` = `obras.prazo_contratual_dias` (0 quando vazio; não afeta os percentuais por escopo).

## Não será tocado

`src/lib/prazoObra.ts`, `src/lib/progressoFisico.ts`, `PagamentosCard.tsx`, `usePagamentosCliente.ts`, `Obras.tsx`, `AditivoDialog.tsx`, `AditivosCard.tsx`, tudo em `src/features/financeiro` e `src/features/cronograma`, migrations, policies e a função `fisico_financeiro_obra`.

## Observações

- O número que a aba Financeiro chamava de "Total Contrato" é a soma das receitas lançadas; com o rótulo novo "Total lançado" ele deixa de se confundir com o valor do contrato informado em "Configurar".
- Se o cronograma for alterado em outra tela, o cartão atualiza ao reabrir a obra.
