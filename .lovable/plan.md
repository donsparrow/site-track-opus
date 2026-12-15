# Início da contagem do prazo por obra (marco zero / Ordem de Serviço)

## O que muda para quem usa

- Em **Obras → Editar obra**, logo abaixo de "Prazo Contratual (dias úteis)", aparece o campo de data **"Início da contagem do prazo (opcional)"**, com o texto de ajuda: "Use quando houver serviços preliminares antes do início efetivo. Em branco, o prazo conta a partir do primeiro diário."
- Com a data preenchida, dias decorridos, dias parados, dias sem diário e previsão de término passam a contar a partir dela — no Cronograma, na tela da obra, no Painel da Obra e nos relatórios ainda não emitidos.
- Com o campo em branco, nada muda: o prazo continua contando a partir do primeiro diário.
- Se a data ainda não chegou, a obra se comporta como "Não iniciada" no prazo: 0 dias decorridos e sem alerta de dias sem diário.
- Diários anteriores à data continuam existindo e aparecendo; só não entram na conta do prazo.
- Relatórios já emitidos ou assinados não mudam (os indicadores deles estão congelados).

## Passos

1. **Banco**: adicionar à obra o campo opcional de data "início da contagem do prazo", com o comentário pedido. Sem mexer em regras de acesso, gatilhos ou outras colunas.
2. **`src/features/cronograma/hooks/useObraPrazoInfo.ts`**
   - Incluir `data_inicio_prazo` na consulta da obra.
   - `primeiroDiario = obra.data_inicio_prazo ?? datasDiarios[0] ?? null`; se `data_inicio_prazo > hojeLocal()`, `primeiroDiario = null`.
   - Interface `ObraPrazoInfo` e nome `primeiroDiario` mantidos (Cronograma, tela da obra e Painel da Obra continuam consumindo igual).
3. **`src/lib/relatorioDados.ts`**
   - Subir a consulta de `obras` já existente para antes do cálculo de `dataInicioReal` e acrescentar `data_inicio_prazo` ao select (sem consulta nova).
   - `dataInicioReal = data_inicio_prazo ?? data do primeiro diário ?? ''`; data futura → `''`.
4. **`src/pages/Obras.tsx`** (diálogo de edição)
   - Novo campo `type="date"` ligado a `editObra.data_inicio_prazo`, com `onChange` próprio (não passa por `handleEditDateChange`, não recalcula o prazo contratual).
   - `data_inicio_prazo` no payload do update (`null` quando vazio).
   - Após salvar, invalidar também `cronogramaKeys.obraPrazo(obraId)`.
5. **Conferência**
   - Edifício Galáxia com a data 10/12/2026: esperado 4 dias úteis consumidos de 95 (10, 11, 14 e 15/12), sem alerta de dias sem diário e sem "Atrasada". Hoje o primeiro diário dela é de 17/11/2026 e há 3 diários antes de 10/12.
   - Uma obra sem o campo: mesmos números de antes.
   - Data futura: "Não iniciada", 0 dias decorridos.
   - A conferência na tela será feita simulando a resposta da obra, sem gravar a data na Edifício Galáxia; o salvamento real fica para você fazer.

## Não será tocado

`src/lib/prazoObra.ts`, `src/features/cronograma/utils.ts`, `src/features/relatorios/indicadores.ts`, `src/lib/progressoFisico.ts`, coluna `obras.data_inicio`, `prazoContratualBase`, relatórios emitidos/assinados, Diário de Obra, paralisações, aditivos, Financeiro, formulário de Nova Obra. Nenhum componente novo.

## Detalhes técnicos

- Migration `0021`: `ALTER TABLE public.obras ADD COLUMN IF NOT EXISTS data_inicio_prazo date NULL;` + `COMMENT ON COLUMN`.
- A lista de obras já carrega todas as colunas da obra, então o campo chega ao diálogo de edição sem alterar a consulta.
- A comparação de data futura usa texto `aaaa-mm-dd` contra `hojeLocal()` de `@/lib/dataLocal`.

## Pontos de atenção

- **Rótulos**: onde hoje aparece "Início Real" (relatório e PDF), passará a aparecer a data do marco, não a do primeiro diário. Segue da regra pedida; os rótulos não serão alterados.
- **Relatório com período anterior ao marco**: se o fim do período do relatório for antes da data de início do prazo (e ela já tiver chegado), os dias decorridos ficam 0, mas o status não vira "Não iniciada", porque a regra de data futura compara com hoje, como pedido. Não trato esse caso além disso.
- **Paralisações anteriores ao marco** deixam de contar como dias parados, pois ficam fora do intervalo.
