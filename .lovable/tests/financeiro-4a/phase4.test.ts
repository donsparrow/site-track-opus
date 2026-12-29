import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, expect, it } from 'vitest';
const db = new PGlite();
const A='00000000-0000-0000-0000-000000000001', B='00000000-0000-0000-0000-000000000002';
const O='00000000-0000-0000-0000-000000000011', F='00000000-0000-0000-0000-000000000012', Z='00000000-0000-0000-0000-000000000013', EMPTY='00000000-0000-0000-0000-000000000014';
const R='00000000-0000-0000-0000-000000000021', RA='00000000-0000-0000-0000-000000000022', RF='00000000-0000-0000-0000-000000000023';
const C='00000000-0000-0000-0000-000000000031', CM='00000000-0000-0000-0000-000000000032', CD='00000000-0000-0000-0000-000000000033', CO='00000000-0000-0000-0000-000000000034', FIX='00000000-0000-0000-0000-000000000035', CB='00000000-0000-0000-0000-000000000036';
let hoje:string,ano:number;
const q=async(sql:string)=>(await db.query(sql)).rows as any[];
const dre=async(regime='competencia',centro='todos')=>(await q(`SELECT financeiro_dre(${ano},'${centro}','${regime}') j`))[0].j;
const rent=async(centro='todos')=>(await q(`SELECT financeiro_rentabilidade_obras('${centro}') j`))[0].j;
const fluxo=async(previstos=true,centro='todos',inicio=hoje,fim='')=>(await q(`SELECT financeiro_fluxo_caixa('${inicio}',${fim ? `'${fim}'` : `('${hoje}'::date+10)`},'${centro}',${previstos}) j`))[0].j;
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${A}'::uuid $$;
 CREATE FUNCTION has_role(uuid,text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT $2=coalesce(nullif(current_setting('test.role',true),''),'admin') $$;
 CREATE FUNCTION get_user_empresa_id(uuid) RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT CASE WHEN current_setting('test.sem_empresa',true)='sim' THEN NULL ELSE '${A}'::uuid END $$;
 CREATE TABLE obras(id uuid PRIMARY KEY,empresa_id uuid,nome text,status text);
 CREATE TABLE financeiro_categorias(id uuid PRIMARY KEY,empresa_id uuid,grupo text,codigo text,nome text,ordem int);
 CREATE TABLE receitas(id uuid PRIMARY KEY,empresa_id uuid,obra_id uuid,categoria_id uuid,descricao text,valor_total numeric,numero_parcelas int,cliente_nome text);
 CREATE TABLE parcelas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),empresa_id uuid,receita_id uuid,valor numeric,data_vencimento date,data_recebimento date,numero_parcela int);
 CREATE TABLE despesas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),empresa_id uuid,obra_id uuid,categoria_id uuid,descricao text,valor numeric,data date,status text,data_pagamento date,data_vencimento date);
 CREATE TABLE obra_fisico_financeiro(obra_id uuid PRIMARY KEY,empresa_id uuid,valor_contrato numeric);
 CREATE TABLE obra_aditivo_valores(obra_id uuid,empresa_id uuid,valor numeric);
 GRANT USAGE ON SCHEMA auth TO authenticated,anon;
 GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
 INSERT INTO obras VALUES('${O}','${A}','Aurora','em_andamento'),('${F}','${A}','Brisa','concluida'),('${Z}','${A}','Custo sem receita','em_andamento'),('${EMPTY}','${A}','Sem movimento','em_andamento'),('${B}','${B}','Outra empresa','em_andamento');
 INSERT INTO financeiro_categorias VALUES('${C}','${A}','receita','obras_reformas','Serviços',1),('${CM}','${A}','custo_direto','materiais','Materiais',2),('${CD}','${A}','custo_direto','mao_obra_propria','Diárias',3),('${CO}','${A}','custo_direto','outros','Outros diretos',4),('${FIX}','${A}','despesa_fixa','aluguel','Aluguel',5),('${CB}','${B}','receita','obras_reformas','Outra empresa',1);
 INSERT INTO receitas VALUES('${R}','${A}','${O}','${C}','Fachada',1000,5,NULL),('${RA}','${A}',NULL,'${C}','Assessoria',80,1,'Cliente Brasil'),('${RF}','${A}','${F}','${C}','Reforma',500,1,NULL),('${B}','${B}','${B}','${CB}','Outra receita',99999,1,NULL);
 INSERT INTO obra_fisico_financeiro VALUES('${O}','${A}',2000),('${F}','${A}',NULL),('${Z}','${A}',0);
 INSERT INTO obra_aditivo_valores VALUES('${O}','${A}',100),('${O}','${A}',200),('${F}','${A}',999),('${O}','${B}',9000);
 `);
 await db.exec(readFileSync('drizzle/migrations/0029_financeiro_dre_rentabilidade_fluxo.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0030_financeiro_fluxo_rotulo_parcela.sql','utf8'));
 const date=(await q(`SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date::text hoje`))[0].hoje; hoje=date; ano=Number(hoje.slice(0,4));
 await db.exec(`INSERT INTO parcelas(empresa_id,receita_id,valor,data_vencimento,data_recebimento,numero_parcela) VALUES
 ('${A}','${R}',100,'${hoje}'::date-5,'${hoje}'::date-1,1),
 ('${A}','${R}',200,'${hoje}','${hoje}',2),
 ('${A}','${R}',300,'${hoje}'::date-1,NULL,3),
 ('${A}','${R}',400,'${hoje}'::date+1,NULL,4),
 ('${A}','${RA}',80,'${hoje}',NULL,1),
 ('${A}','${RF}',500,make_date(${ano-1},12,1),make_date(${ano-1},12,2),1),
 ('${B}','${B}',99999,'${hoje}','${hoje}',1);
 INSERT INTO despesas(empresa_id,obra_id,categoria_id,descricao,valor,data,status,data_pagamento,data_vencimento) VALUES
 ('${A}','${O}','${CD}','Equipe',50,'${hoje}'::date-2,'pendente',NULL,'${hoje}'),
 ('${A}','${O}','${CM}','Materiais',100,'${hoje}'::date-2,'pago','${hoje}'::date-1,'${hoje}'::date-2),
 ('${A}','${O}','${CO}','Direto',25,'${hoje}','pago','${hoje}','${hoje}'),
 ('${A}','${O}','${FIX}','Fixo',999,'${hoje}','pago','${hoje}','${hoje}'),
 ('${A}','${O}','${CM}','Material futuro',900,'${hoje}'::date+1,'pendente',NULL,'${hoje}'::date+1),
 ('${A}',NULL,'${FIX}','Aluguel',20,'${hoje}','pendente',NULL,'${hoje}'),
 ('${A}',NULL,'${FIX}','Vencido',30,'${hoje}'::date-3,'pendente',NULL,'${hoje}'::date-1),
 ('${A}',NULL,'${FIX}','Sem vencimento',40,'${hoje}','pendente',NULL,NULL),
 ('${A}','${Z}','${CM}','Custo isolado',10,'${hoje}','pendente',NULL,'${hoje}'::date+1),
 ('${B}','${B}','${CB}','Outra despesa',99999,'${hoje}','pago','${hoje}','${hoje}');
 SET ROLE authenticated;`);
});
afterAll(()=>db.close());
it('DRE competência usa vencimento de parcelas e data de despesas incluindo pendentes',async()=>{
 const j=await dre();expect(j.ano).toBe(ano);expect(j.regime).toBe('competencia');expect(j.linhas.filter((l:any)=>l.grupo==='receita').reduce((s:number,l:any)=>s+l.total,0)).toBe(1080);
 expect(j.linhas.filter((l:any)=>l.categoria_id===CM).reduce((s:number,l:any)=>s+l.total,0)).toBe(1010);expect(j.linhas.some((l:any)=>l.categoria_id===CD&&l.total===50)).toBe(true);
 expect(j.linhas.every((l:any)=>l.mes.startsWith(String(ano))&&l.total!==0)).toBe(true);
});
it('DRE caixa usa recebimento e pagamento, sem pendentes nem outros anos',async()=>{
 const j=await dre('caixa');expect(j.linhas.filter((l:any)=>l.grupo==='receita').reduce((s:number,l:any)=>s+l.total,0)).toBe(300);expect(j.linhas.filter((l:any)=>l.grupo!=='receita').reduce((s:number,l:any)=>s+l.total,0)).toBe(1124);
 expect(j.linhas.some((l:any)=>l.categoria_id===CD)).toBe(false);
});
it('DRE centro administrativo e obra isolam os totais',async()=>{expect((await dre('competencia','administrativo')).linhas.filter((l:any)=>l.grupo==='receita').reduce((s:number,l:any)=>s+l.total,0)).toBe(80);expect((await dre('competencia',O)).linhas.filter((l:any)=>l.grupo==='receita').reduce((s:number,l:any)=>s+l.total,0)).toBe(1000);});
it('rentabilidade soma contrato e aditivos sem multiplicação por parcelas/despesas',async()=>{const a=(await rent()).find((l:any)=>l.obra_id===O);expect(a).toMatchObject({contrato:2300,contrato_informado:true,recebido:300,a_receber:700,faturado:600,diarias:50,materiais:100,outros_custos:25,custos_diretos:175,resultado:425,margem_pct:70.83,custo_sobre_contrato_pct:7.61});});
it('contrato nulo usa receitas e não soma aditivos novamente',async()=>{expect((await rent()).find((l:any)=>l.obra_id===F)).toMatchObject({contrato:500,contrato_informado:false,recebido:500,faturado:500,margem_pct:100});});
it('faturado ou contrato zero retorna porcentagem null e inclui obra só com despesas',async()=>{expect((await rent()).find((l:any)=>l.obra_id===Z)).toMatchObject({contrato:0,contrato_informado:true,faturado:0,custos_diretos:10,resultado:-10,margem_pct:null,custo_sobre_contrato_pct:null});});
it('rentabilidade ordena nomes, exclui obra sem movimento e administrativo retorna vazio',async()=>{const j=await rent();expect(j.map((l:any)=>l.nome)).toEqual(['Aurora','Brisa','Custo sem receita']);expect(await rent('administrativo')).toEqual([]);expect((await rent(O)).map((l:any)=>l.obra_id)).toEqual([O]);});
it('fluxo saldo inicial só anteriores ao início; recebidos menos pagos',async()=>{expect((await fluxo(false)).saldo_inicial).toBe(500);const ms=(await fluxo(false)).movimentos;expect(ms[0]).toMatchObject({tipo:'entrada',valor:200});expect(ms.filter((m:any)=>m.tipo==='saida').map((m:any)=>m.valor).sort((a:number,b:number)=>a-b)).toEqual([25,999]);});
it('fluxo previstos usa greatest(início,hoje), não inclui vencidos nem sem vencimento',async()=>{const j=await fluxo(true,'todos',`${ano}-01-01`);const ps=j.movimentos.filter((m:any)=>m.previsto);expect(ps.map((m:any)=>m.valor).sort((a:number,b:number)=>a-b)).toEqual([10,20,50,80,400,900]);expect(ps.every((m:any)=>m.data>=hoje)).toBe(true);});
it('fluxo ordena realizados antes dos previstos e entradas antes das saídas no mesmo dia',async()=>{const ms=(await fluxo()).movimentos.filter((m:any)=>m.data===hoje);expect(ms.map((m:any)=>[m.previsto,m.tipo])).toEqual([[false,'entrada'],[false,'saida'],[false,'saida'],[true,'entrada'],[true,'saida'],[true,'saida']]);});
it('fluxo descrição, cliente avulso, categoria e origem preservados',async()=>{const m=(await fluxo(true,'administrativo')).movimentos.find((m:any)=>m.tipo==='entrada');expect(m).toMatchObject({descricao:'Assessoria',cliente:'Cliente Brasil',centro:'J&A Administrativo',categoria:'Serviços',valor:80,origem:'parcela',previsto:true});expect(m.origem_id).toMatch(/^[0-9a-f-]{36}$/);});
it('fluxo período histórico não inclui previstos anteriores a hoje',async()=>{const j=await fluxo(true,'todos',`${ano-1}-01-01`,`${ano-1}-12-31`);expect(j.movimentos).toHaveLength(1);expect(j.movimentos[0]).toMatchObject({valor:500,previsto:false});});
it.each(['admin','super_admin'])('%s vê somente sua empresa nas três funções, mesmo solicitando obra externa',async(role)=>{await db.exec(`SELECT set_config('test.role','${role}',false)`);expect((await dre()).linhas.some((l:any)=>l.categoria_id===CB)).toBe(false);expect((await rent()).some((l:any)=>l.obra_id===B)).toBe(false);expect((await fluxo()).movimentos.some((m:any)=>m.valor===99999)).toBe(false);expect((await dre('caixa',B)).linhas).toEqual([]);expect(await rent(B)).toEqual([]);expect(await fluxo(true,B)).toEqual({saldo_inicial:0,movimentos:[]});await db.exec(`SELECT set_config('test.role','admin',false)`);});
it.each(['trabalhador','cliente','sindico'])('%s não executa as funções financeiras',async(role)=>{await db.exec(`SELECT set_config('test.role','${role}',false)`);await expect(dre()).rejects.toThrow('Sem permissão para o Financeiro.');await expect(rent()).rejects.toThrow('Sem permissão para o Financeiro.');await expect(fluxo()).rejects.toThrow('Sem permissão para o Financeiro.');await db.exec(`SELECT set_config('test.role','admin',false)`);});
it('sem empresa recusa todas as funções',async()=>{await db.exec(`SELECT set_config('test.sem_empresa','sim',false)`);await expect(dre()).rejects.toThrow('sem empresa');await expect(rent()).rejects.toThrow('sem empresa');await expect(fluxo()).rejects.toThrow('sem empresa');await db.exec(`SELECT set_config('test.sem_empresa','nao',false)`);});
it('validação de centro, regime, ano e período inválidos',async()=>{await expect(dre('outro')).rejects.toThrow('Regime');await expect(dre('caixa','inválido')).rejects.toThrow('Centro');await expect(rent('inválido')).rejects.toThrow('Centro');await expect(fluxo(true,'inválido')).rejects.toThrow('Centro');await expect(db.exec(`SELECT financeiro_dre(NULL,'todos','caixa')`)).rejects.toThrow('Ano');await expect(fluxo(true,'todos','2026-12-31','2026-01-01')).rejects.toThrow('Período');});
it('funções STABLE SECURITY INVOKER, search_path público e execute somente authenticated',async()=>{const rows=await q(`SELECT proname,provolatile,prosecdef,proconfig,has_function_privilege('anon',p.oid,'EXECUTE') anon,has_function_privilege('authenticated',p.oid,'EXECUTE') autenticado FROM pg_proc p WHERE proname IN ('financeiro_dre','financeiro_rentabilidade_obras','financeiro_fluxo_caixa')`);expect(rows).toHaveLength(3);for(const r of rows)expect(r).toMatchObject({provolatile:'s',prosecdef:false,proconfig:['search_path=public'],anon:false,autenticado:true});});
it('anon não tem EXECUTE mesmo antes da validação de papel',async()=>{await db.exec('RESET ROLE; SET ROLE anon');await expect(dre()).rejects.toThrow('permission denied');await expect(rent()).rejects.toThrow('permission denied');await expect(fluxo()).rejects.toThrow('permission denied');await db.exec('RESET ROLE; SET ROLE authenticated');});
it('agregação usa arredondamento de duas casas',async()=>{await db.exec(`RESET ROLE;INSERT INTO despesas(empresa_id,obra_id,categoria_id,descricao,valor,data,status,data_pagamento) VALUES('${A}',NULL,'${CO}','Arredondamento',1.235,'${hoje}','pago','${hoje}');SET ROLE authenticated`);expect((await dre('caixa','administrativo')).linhas.find((l:any)=>l.categoria_id===CO).total).toBe(1.24);expect((await fluxo(false,'administrativo')).movimentos.find((m:any)=>m.descricao==='Arredondamento').valor).toBe(1.24);});

it('fluxo preserva sufixo de múltiplas parcelas realizadas e previstas', async () => { const ms=(await fluxo()).movimentos.filter((m:any)=>m.origem==='parcela' && m.centro==='Aurora'); expect(ms.find((m:any)=>!m.previsto).descricao).toBe('Fachada — parcela 2/5'); expect(ms.find((m:any)=>m.previsto).descricao).toBe('Fachada — parcela 4/5'); });
it('fluxo parcela única realizada não recebe sufixo', async () => { const ms=(await fluxo(false,'todos',`${ano-1}-01-01`,`${ano-1}-12-31`)).movimentos; expect(ms[0].descricao).toBe('Reforma'); });
