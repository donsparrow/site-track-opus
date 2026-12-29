import { describe, it, expect } from 'vitest';
import { calcularFluxo, construirDre, corMargem, ordenarRentabilidade, type DreLinha, type MovimentoCaixa, type RentabilidadeObra } from './relatoriosGerenciais';
import { parcelaAvulsaDashboard } from './dashboardAvulsos';
import { abaFinanceiro } from './contas';
const movimento = (id:string, tipo:'entrada'|'saida', valor:number, previsto=false):MovimentoCaixa => ({origem_id:id,origem:'parcela',data:'2026-12-29',tipo,valor,previsto,descricao:id,centro:'J&A Administrativo',cliente:null,categoria:'Serviços'});
const linha = (grupo:string,total:number,mes='2026-01'):DreLinha => ({grupo,total,mes,categoria_id:grupo,categoria_nome:grupo,ordem:1});
describe('Fluxo de caixa',()=>{
 it('inicia no saldo anterior e separa realizados de previstos',()=>{const f=calcularFluxo({saldo_inicial:500,movimentos:[movimento('s','saida',200),movimento('p','entrada',400,true),movimento('e','entrada',100)]});expect(f.linhas.map(m=>m.saldo)).toEqual([600,400,800]);expect(f.realizado).toBe(400);expect(f.previsto).toBe(800);expect(f.entradas).toBe(100);expect(f.saidas).toBe(200);expect(f.entradasPrevistas).toBe(400);});
 it('soma centavos sem deriva e calcula saídas previstas',()=>{const f=calcularFluxo({saldo_inicial:0.1,movimentos:[movimento('a','entrada',0.2),movimento('b','saida',0.5,true)]});expect(f.linhas[0].saldo).toBe(0.3);expect(f.previsto).toBe(-0.2);expect(f.saidasPrevistas).toBe(0.5);});
 it('sem previstos, saldo final é realizado',()=>{const f=calcularFluxo({saldo_inicial:10,movimentos:[movimento('a','saida',20)]});expect(f.realizado).toBe(-10);expect(f.previsto).toBe(-10);});
});
describe('DRE anual',()=>{
 const rows=construirDre([linha('receita',1000),linha('imposto',100),linha('custo_direto',300),linha('despesa_fixa',200),linha('investimento',50)]);
 it.each([['liquida',900],['margem',600],['operacional',400],['final',350]])('deriva %s da receita menos os grupos anteriores',(id,total)=>{expect(rows.find(r=>r.id===id)?.total).toBe(total);});
 it('despesas negativas e percentual da receita bruta',()=>{expect(rows.find(r=>r.id==='custo_direto')?.total).toBe(-300);expect(rows.find(r=>r.id==='custo_direto')?.pct).toBe(-30);expect(rows.find(r=>r.id==='final')?.pct).toBe(35);});
 it('todos os meses e total anual, sem categorias duplicadas',()=>{const r=construirDre([linha('receita',100,'2026-01'),linha('receita',200,'2026-12')]);expect(r.find(r=>r.id==='receita')?.meses).toEqual([100,0,0,0,0,0,0,0,0,0,0,200]);expect(r.find(r=>r.id==='receita')?.total).toBe(300);expect(r.filter(r=>r.categoria)).toHaveLength(1);});
 it('sem receita não divide por zero e conserva resultado negativo',()=>{const r=construirDre([linha('despesa_fixa',100)]);expect(r.find(r=>r.id==='final')?.total).toBe(-100);expect(r.find(r=>r.id==='final')?.pct).toBeNull();});
 it('exportação conserva categorias mesmo que a tela feche grupos',()=>{expect(rows.filter(r=>r.categoria)).toHaveLength(5);});
});
describe('Rentabilidade',()=>{
 it.each([[35,'success'],[34.99,'warning'],[20,'warning'],[19.99,'destructive'],[-5,'destructive'],[null,'muted']])('faixa de margem %s',(v,c)=>expect(corMargem(v as number|null)).toBe(c));
 it('menor margem primeiro e valores indefinidos ao fim',()=>{const rows=[{nome:'A',margem_pct:40,resultado:10},{nome:'B',margem_pct:10,resultado:-20},{nome:'C',margem_pct:null,resultado:0}] as RentabilidadeObra[];expect(ordenarRentabilidade(rows,'margem_pct').map(r=>r.nome)).toEqual(['B','A','C']);expect(ordenarRentabilidade(rows,'resultado',false).map(r=>r.nome)).toEqual(['A','C','B']);});
});
describe('links e alertas avulsos',()=>{
 it('identifica centro administrativo com cliente e parcela',()=>{const p=parcelaAvulsaDashboard({id:'p',valor:20,status:'pendente',data_vencimento:'2026-12-01',data_recebimento:null,receita_id:'r',numero_parcela:2,receitas:{cliente_nome:'Cliente Brasil',numero_parcelas:3}});expect(p.obra_id).toBeNull();expect(p.obra_nome).toBe('J&A Administrativo · Cliente Brasil');expect(p.numero_parcela).toBe(2);});
 it.each([['extrato','fluxo'],['dre','dre'],['rentabilidade','rentabilidade'],['receitas','receber']])('aceita aba %s',(a,b)=>expect(abaFinanceiro(a)).toBe(b));
});
