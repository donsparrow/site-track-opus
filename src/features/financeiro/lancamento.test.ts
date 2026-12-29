import { describe, expect, it } from 'vitest';
import { gerarRecorrencia, prepararLancamento, tipoLegadoCategoria, type LancamentoInput } from './lancamento';
const categoria = { id: 'cat', codigo: 'materiais', nome: 'Materiais', tipo: 'despesa', grupo: 'custo_direto', ordem: 1, ativo: true };
const base: LancamentoInput = { tipo: 'despesa', condicao: 'avista', obraId: 'obra', categoria, descricao: 'Material', valor: 100, data: '2026-12-29', parcelas: [], chaveEnvio: 'chave', grupoId: 'grupo', forma: 'pix', jaPago: true };
const receita = { ...base, tipo: 'receita' as const, categoria: { ...categoria, codigo: 'obras_reformas', tipo: 'receita' } };
it.each([['materiais', 'material'], ['mao_obra_propria', 'mao_obra'], ['ferramentas_consumiveis', 'ferramenta'], ['manutencao_ferramentas', 'manutencao'], ['das', 'outros']])('categoria %s gera tipo %s', (codigo, tipo) => expect(tipoLegadoCategoria(codigo)).toBe(tipo));
it('recorrência mensal ajusta dia 31 a fevereiro e mantém mês seguinte', () => {
 expect(gerarRecorrencia(50, 31, '2027-01', '2027-03')).toEqual([{ valor: 50, data_vencimento: '2027-01-31' }, { valor: 50, data_vencimento: '2027-02-28' }, { valor: 50, data_vencimento: '2027-03-31' }]);
 expect(gerarRecorrencia(50, 31, '2028-02', '2028-02')[0].data_vencimento).toBe('2028-02-29');
});
it('recorrência aceita 36 meses mas não 37 nem fim anterior', () => {
 expect(gerarRecorrencia(1, 1, '2027-01', '2029-12')).toHaveLength(36);
 expect(() => gerarRecorrencia(1, 1, '2027-01', '2030-01')).toThrow('36 meses');
 expect(() => gerarRecorrencia(1, 1, '2027-02', '2027-01')).toThrow();
});
it.each([0, 32, 1.5])('recorrência bloqueia dia %s', dia => expect(() => gerarRecorrencia(10, dia, '2027-01', '2027-02')).toThrow());
it('receita à vista tem vencimento na data do serviço e recebimento opcional', () => {
 const p = prepararLancamento({ ...receita, jaRecebido: true, recebidaEm: '2026-12-30' }, 'empresa');
 expect(p.tipo).toBe('receita'); if (p.tipo !== 'receita') throw Error();
 expect(p.rpc).toMatchObject({ _parcelas: [{ valor: 100, data_vencimento: '2026-12-29' }], _forma_pagamento: 'avista', _recebida_em: '2026-12-30', _forma_recebimento: 'pix', _chave_envio: 'chave', _categoria_id: 'cat' });
 const pendente = prepararLancamento(receita, 'empresa'); if (pendente.tipo !== 'receita') throw Error(); expect(pendente.rpc._recebida_em).toBeNull();
});
it('receita avulsa bloqueia documento inválido e grava CPF válido normalizado', () => {
 expect(() => prepararLancamento({ ...receita, obraId: null, clienteNome: 'Cliente', clienteDocumento: '111.111.111-11' }, 'empresa')).toThrow('CPF ou CNPJ válido');
 const p = prepararLancamento({ ...receita, obraId: null, clienteNome: ' Cliente ', clienteDocumento: '529.982.247-25' }, 'empresa');
 if (p.tipo !== 'receita') throw Error(); expect(p.rpc).toMatchObject({ _obra_id: null, _cliente_nome: 'Cliente', _cliente_documento: '52998224725' });
});
it('receita parcelada preserva soma e não marca recebimento', () => {
 const parcelas = [{ valor: 40, data_vencimento: '2027-01-01' }, { valor: 60, data_vencimento: '2027-02-01' }];
 const p = prepararLancamento({ ...receita, condicao: 'parcelado', parcelas, jaRecebido: true, recebidaEm: '2026-12-29' }, 'empresa');
 if (p.tipo !== 'receita') throw Error(); expect(p.rpc).toMatchObject({ _valor_total: 100, _forma_pagamento: 'parcelado', _parcelas: parcelas, _recebida_em: null });
 expect(() => prepararLancamento({ ...receita, condicao: 'parcelado', parcelas: [{ ...parcelas[0], valor: 41 }, parcelas[1]] }, 'empresa')).toThrow('soma');
});
it('mensalidade usa soma como valor total da receita', () => {
 const p = prepararLancamento({ ...receita, condicao: 'recorrente', valor: 50, parcelas: gerarRecorrencia(50, 31, '2027-01', '2027-03') }, 'empresa');
 if (p.tipo !== 'receita') throw Error(); expect(p.rpc._valor_total).toBe(150); expect(p.rpc._forma_pagamento).toBe('parcelado'); expect(p.quantidade).toBe(3);
});
it('despesa à vista paga usa avista; desmarcada exige vencimento e usa prazo', () => {
 const paga = prepararLancamento(base, 'empresa'); if (paga.tipo !== 'despesa') throw Error(); expect(paga.despesas[0]).toMatchObject({ tipo_pagamento: 'avista', data: '2026-12-29', data_vencimento: null });
 expect(() => prepararLancamento({ ...base, jaPago: false }, 'empresa')).toThrow('vencimento');
 const pendente = prepararLancamento({ ...base, jaPago: false, vencimento: '2027-01-10', obraId: null }, 'empresa');
 if (pendente.tipo !== 'despesa') throw Error(); expect(pendente.despesas[0]).toMatchObject({ obra_id: null, tipo_pagamento: 'prazo', data_vencimento: '2027-01-10' });
});
it('despesa parcelada preserva competência, grupo e descrição numerada em todas as linhas', () => {
 const p = prepararLancamento({ ...base, condicao: 'parcelado', parcelas: [{ valor: 40, data_vencimento: '2027-01-01' }, { valor: 60, data_vencimento: '2027-02-01' }] }, 'empresa');
 if (p.tipo !== 'despesa') throw Error(); expect(p.despesas).toEqual([40, 60].map((valor, i) => ({ empresa_id: 'empresa', obra_id: 'obra', categoria_id: 'cat', tipo: 'material', forma_pagamento: 'pix', descricao: `Material — parcela ${i + 1}/2`, valor, data: '2026-12-29', tipo_pagamento: 'prazo', data_vencimento: `2027-0${i + 1}-01`, grupo_id: 'grupo', grupo_tipo: 'parcelado', grupo_numero: i + 1, grupo_total: 2 })));
});
it('despesa recorrente usa vencimento mensal também como competência', () => {
 const p = prepararLancamento({ ...base, condicao: 'recorrente', parcelas: gerarRecorrencia(100, 31, '2027-01', '2027-03') }, 'empresa');
 if (p.tipo !== 'despesa') throw Error(); expect(p.despesas.every(d => d.data === d.data_vencimento && d.tipo_pagamento === 'prazo' && d.grupo_tipo === 'recorrente')).toBe(true); expect(p.total).toBe(300);
});
it('despesa parcelada aceita 24 mas não 25 parcelas', () => {
 const linhas = (n: number) => Array.from({ length: n }, () => ({ valor: 1, data_vencimento: '2027-01-01' }));
 expect(prepararLancamento({ ...base, condicao: 'parcelado', valor: 24, parcelas: linhas(24) }, 'empresa').quantidade).toBe(24);
 expect(() => prepararLancamento({ ...base, condicao: 'parcelado', valor: 25, parcelas: linhas(25) }, 'empresa')).toThrow();
});
it.each([{ valor: 0 }, { valor: -1 }, { descricao: ' ' }, { categoria: { ...categoria, ativo: false } }])('validação bloqueia lançamento incompleto %j', input => expect(() => prepararLancamento({ ...base, ...input }, 'empresa')).toThrow());
