import { expect, it } from 'vitest';
import { abaFinanceiro, contaParcela, type ParcelaLista, atendeChip, filtrarContas, selecionadasValidas, statusConta, type Conta } from './contas';
const hoje = '2026-12-29', inicio = '2026-12-01', fim = '2026-12-31';
const c: Conta = { id: '1', valor: 100, aberta: true, vencimento: '2026-12-28', baixa: null, revisar: true, busca: 'Manutenção · Condomínio · J&A Administrativo · Impostos' };
it('em aberto inclui vencidas e a vencer mas não recebidas', () => { expect(atendeChip(c, 'aberto', inicio, fim, hoje)).toBe(true); expect(atendeChip({ ...c, aberta: false }, 'aberto', inicio, fim, hoje)).toBe(false); });
it('vence hoje não é vencida e integra a vencer', () => { const d = { ...c, vencimento: hoje }; expect(atendeChip(d, 'vencidas', inicio, fim, hoje)).toBe(false); expect(atendeChip(d, 'a_vencer', inicio, fim, hoje)).toBe(true); expect(statusConta(d, hoje)).toBe('Vence hoje'); });
it('vencidas exclui pagas mesmo com vencimento antigo', () => { expect(atendeChip(c, 'vencidas', inicio, fim, hoje)).toBe(true); expect(atendeChip({ ...c, aberta: false }, 'vencidas', inicio, fim, hoje)).toBe(false); });
it('sem vencimento permanece aberta sem classificação a vencer', () => { const d = { ...c, vencimento: null }; expect(atendeChip(d, 'a_vencer', inicio, fim, hoje)).toBe(false); expect(statusConta(d, hoje)).toBe('Pendente · sem vencimento'); });
it.each(['2026-12-01', '2026-12-31'])('recebidas/pagas respeitam período inclusivo %s', baixa => { expect(atendeChip({ ...c, aberta: false, baixa }, 'periodo', inicio, fim, hoje)).toBe(true); });
it.each(['2026-11-30', '2027-01-01', null])('baixa fora do período %s não aparece', baixa => { expect(atendeChip({ ...c, aberta: false, baixa }, 'periodo', inicio, fim, hoje)).toBe(false); });
it('revisar exige marca e pendência', () => { expect(atendeChip(c, 'revisar', inicio, fim, hoje)).toBe(true); expect(atendeChip({ ...c, revisar: false }, 'revisar', inicio, fim, hoje)).toBe(false); expect(atendeChip({ ...c, aberta: false }, 'revisar', inicio, fim, hoje)).toBe(false); });
it.each(['manutencao', 'CONDOMÍNIO', 'administrativo', 'impostos'])('busca descrição, cliente, centro e categoria sem acento: %s', busca => { expect(filtrarContas([c], 'aberto', busca, inicio, fim, hoje)).toHaveLength(1); expect(filtrarContas([c], 'aberto', 'inexistente', inicio, fim, hoje)).toHaveLength(0); });
it('seleção exclui baixadas e ids ausentes da lista', () => { expect(selecionadasValidas([c, { ...c, id: '2', aberta: false }], ['1', '2', '3']).map(c => c.id)).toEqual(['1']); });
it('links antigos abrem as novas abas sem perder modo contratos', () => { expect(abaFinanceiro('receitas')).toBe('receber'); expect(abaFinanceiro('despesas')).toBe('pagar'); expect(abaFinanceiro(null)).toBe('visao'); expect(abaFinanceiro('extrato')).toBe('fluxo'); });

it.each([1, 3])("busca só contém parcela n/N quando total %s > 1", total => { const p = { id: "p", numero_parcela: 1, valor: 20, receitas: { descricao: "Serviço", numero_parcelas: total, obra_id: null } } as ParcelaLista; expect(contaParcela(p).busca.includes(`parcela 1/${total}`)).toBe(total > 1); });
