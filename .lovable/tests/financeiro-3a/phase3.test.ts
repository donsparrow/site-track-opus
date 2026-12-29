import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { expect, it, beforeAll, afterAll } from 'vitest';
const db = new PGlite();
const A='00000000-0000-0000-0000-000000000001', B='00000000-0000-0000-0000-000000000002';
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${A}'::uuid $$;
 CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT $2=coalesce(current_setting('test.role',true),'admin') $$;
 CREATE FUNCTION public.get_user_empresa_id(uuid) RETURNS uuid LANGUAGE sql AS $$ SELECT '${A}'::uuid $$;
 CREATE FUNCTION update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at:=now(); RETURN NEW; END $$;
 CREATE TABLE empresas(id uuid PRIMARY KEY DEFAULT gen_random_uuid());
 CREATE TABLE obras(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),nome text,empresa_id uuid);
 CREATE TABLE funcionarios(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),nome text);
 CREATE TABLE funcionario_fechamentos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),funcionario_id uuid,empresa_id uuid,periodo_inicio date,periodo_fim date,detalhamento_obras jsonb,valor_nao_alocado numeric,status text);
 CREATE TABLE receitas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),obra_id uuid NOT NULL CONSTRAINT receitas_obra_id_fkey REFERENCES obras(id) ON DELETE CASCADE,empresa_id uuid DEFAULT '${A}',descricao text,valor_total numeric,forma_pagamento text,numero_parcelas int,observacoes text,chave_envio uuid UNIQUE,updated_at timestamptz DEFAULT '2020-01-01');
 CREATE TABLE despesas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),obra_id uuid NOT NULL CONSTRAINT despesas_obra_id_fkey REFERENCES obras(id) ON DELETE CASCADE,empresa_id uuid DEFAULT '${A}',tipo text DEFAULT 'outros',tipo_pagamento text DEFAULT 'avista',descricao text,valor numeric,data date DEFAULT CURRENT_DATE,data_vencimento date,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT '2020-01-01');
 CREATE TABLE parcelas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),receita_id uuid,numero_parcela int,valor numeric,data_vencimento date,data_recebimento date,empresa_id uuid);
 CREATE FUNCTION criar_receita_com_parcelas(uuid,text,numeric,text,text,jsonb,uuid) RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
 CREATE FUNCTION auto_despesa_fechamento_funcionario() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
 CREATE TRIGGER fechamento AFTER INSERT ON funcionario_fechamentos FOR EACH ROW EXECUTE FUNCTION auto_despesa_fechamento_funcionario();
 CREATE TRIGGER trg_updated_at_receitas BEFORE UPDATE ON receitas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
 CREATE TRIGGER update_receitas_updated_at BEFORE UPDATE ON receitas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
 CREATE TRIGGER trg_updated_at_despesas BEFORE UPDATE ON despesas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
 CREATE TRIGGER update_despesas_updated_at BEFORE UPDATE ON despesas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
 CREATE TABLE financeiro_anexos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),empresa_id uuid);
 CREATE FUNCTION auto_despesa_material() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO despesas(obra_id,empresa_id,tipo,valor) VALUES(NEW.obra_id,NEW.empresa_id,'material',NEW.valor); RETURN NEW; END $$;
 CREATE FUNCTION auto_despesa_manutencao() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO despesas(obra_id,empresa_id,tipo,valor) VALUES(NEW.obra_id,NEW.empresa_id,'manutencao',NEW.valor); RETURN NEW; END $$;
 INSERT INTO empresas VALUES('${A}'),('${B}'); INSERT INTO obras VALUES('${A}','Obra A','${A}'),('${B}','Obra B','${B}'); INSERT INTO funcionarios VALUES('${A}','Teste');
 INSERT INTO receitas(obra_id,descricao,valor_total) VALUES('${A}','legado',100);
 INSERT INTO despesas(obra_id,tipo,tipo_pagamento,valor,data) VALUES('${A}','material','prazo',10,'2020-01-01'),('${A}','mao_obra','avista',20,'2020-01-02');
 INSERT INTO funcionario_fechamentos(id,funcionario_id,empresa_id,periodo_inicio,periodo_fim,valor_nao_alocado) VALUES('${A}','${A}','${A}','2020-01-01','2020-01-14',300);`);
 for(const p of ['0024_financeiro_base_empresa.sql','0025_financeiro_defaults_compativeis.sql','0026_financeiro_defaults_tipos_legados.sql','0027_financeiro_visao_geral_seguranca_reabertura.sql']) await db.exec(readFileSync('/dev-server/drizzle/migrations/'+p,'utf8'));
 await db.exec(`ALTER TABLE receitas ENABLE ROW LEVEL SECURITY; ALTER TABLE despesas ENABLE ROW LEVEL SECURITY; ALTER TABLE parcelas ENABLE ROW LEVEL SECURITY; ALTER TABLE financeiro_anexos ENABLE ROW LEVEL SECURITY; GRANT ALL ON receitas,despesas,parcelas,financeiro_anexos,obras TO authenticated; GRANT USAGE ON SCHEMA auth TO authenticated;`);
 await db.exec(`ALTER TABLE parcelas ADD COLUMN status text DEFAULT 'pendente', ADD COLUMN forma_pagamento text;
 CREATE OR REPLACE FUNCTION public.get_user_empresa_id(uuid) RETURNS uuid LANGUAGE sql AS $$ SELECT CASE WHEN current_setting('test.sem_empresa',true)='sim' THEN NULL ELSE '${A}'::uuid END $$;
 INSERT INTO despesas(descricao,valor,tipo_pagamento,status,created_at,data_pagamento) VALUES
 ('antes',11,'prazo','pendente','2026-12-29 20:31:54+00',NULL),
 ('limite',12,'prazo','pendente','2026-12-29 20:31:55+00',NULL),
 ('depois',13,'prazo','pendente','2026-12-29 20:31:56+00',NULL),
 ('paga',14,'prazo','pago','2026-12-28',CURRENT_DATE),
 ('avista',15,'avista','pendente','2026-12-28',NULL);`);
 await db.exec(readFileSync('.lovable/tests/financeiro-3a/funcoes-anteriores.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0028_financeiro_empresa_grupos_revisao_recebimento.sql','utf8'));
});


afterAll(()=>db.close());
const q=async(sql)=>(await db.query(sql)).rows;
const reset=async()=>{await db.exec(`RESET ROLE; SELECT set_config('test.role','admin',false),set_config('test.sem_empresa','nao',false); DELETE FROM parcelas; DELETE FROM despesas; DELETE FROM receitas;`)};
const G='00000000-0000-0000-0000-000000000099';
const overview=async(centro='todos')=>(await q(`SELECT financeiro_visao_geral('2026-12-01','2026-12-31','${centro}') j`))[0].j;
it('marca apenas pendentes a prazo anteriores ao corte sem alterar timestamps',async()=>{
 const rows=await q(`SELECT descricao,revisao_pendente,updated_at::text FROM despesas WHERE descricao IN ('antes','limite','depois','paga','avista') ORDER BY descricao`);
 expect(rows.map(r=>[r.descricao,r.revisao_pendente])).toEqual([['antes',true],['avista',false],['depois',false],['limite',false],['paga',false]]);
 expect(rows.every(r=>r.updated_at==='2020-01-01 00:00:00+00')).toBe(true);
 expect((await q(`SELECT tgenabled FROM pg_trigger WHERE tgrelid='despesas'::regclass AND tgname IN ('trg_updated_at_despesas','update_despesas_updated_at')`)).map(r=>r.tgenabled)).toEqual(['O','O']);
});
it('nova despesa força revisão falsa; pagar limpa a marca e edição pendente preserva',async()=>{
 await reset();await db.exec(`INSERT INTO despesas(id,valor,tipo_pagamento,status,revisao_pendente) VALUES('${G}',10,'prazo','pendente',true)`);
 expect((await q(`SELECT revisao_pendente FROM despesas WHERE id='${G}'`))[0].revisao_pendente).toBe(false);
 await db.exec(`UPDATE despesas SET revisao_pendente=true WHERE id='${G}'; UPDATE despesas SET descricao='revista' WHERE id='${G}'`);
 expect((await q(`SELECT revisao_pendente FROM despesas WHERE id='${G}'`))[0].revisao_pendente).toBe(true);
 await db.exec(`UPDATE despesas SET status='pago',data_pagamento=CURRENT_DATE WHERE id='${G}'`);
 expect((await q(`SELECT revisao_pendente FROM despesas WHERE id='${G}'`))[0].revisao_pendente).toBe(false);
});
it('aceita grupo completo ou vazio e impede clique duplo',async()=>{
 await reset();await db.exec(`INSERT INTO despesas(valor) VALUES(1); INSERT INTO despesas(valor,grupo_id,grupo_tipo,grupo_numero,grupo_total) VALUES(2,'${G}','parcelado',1,2),(3,'${G}','parcelado',2,2)`);
 await expect(db.exec(`INSERT INTO despesas(valor,grupo_id,grupo_tipo,grupo_numero,grupo_total) VALUES(2,'${G}','parcelado',1,2)`)).rejects.toThrow('despesas_grupo_numero_unique');
 expect((await q(`SELECT count(*)::int n FROM despesas`))[0].n).toBe(3);
});
it.each([['NULL',"'recorrente'",1,2],[`'${G}'`,'NULL',1,2],[`'${G}'`,"'recorrente'",'NULL',2],[`'${G}'`,"'recorrente'",1,'NULL'],[`'${G}'`,"'recorrente'",0,2],[`'${G}'`,"'recorrente'",3,2],[`'${G}'`,"'outro'",1,2]])('rejeita grupo inválido %s %s %s %s',async(id,type,num,total)=>{
 await reset();await expect(db.exec(`INSERT INTO despesas(valor,grupo_id,grupo_tipo,grupo_numero,grupo_total) VALUES(1,${id},${type},${num},${total})`)).rejects.toThrow();
});
it.each(['admin','super_admin'])('%s encerra só recorrentes pendentes a partir da data, nunca pagas',async(role)=>{
 await reset();await db.exec(`INSERT INTO despesas(valor,tipo_pagamento,status,data_pagamento,data_vencimento,grupo_id,grupo_tipo,grupo_numero,grupo_total) VALUES
 (1,'prazo','pendente',NULL,'2026-12-30','${G}','recorrente',1,5),
 (2,'prazo','pendente',NULL,'2026-12-31','${G}','recorrente',2,5),
 (3,'prazo','pendente',NULL,'2027-01-01','${G}','recorrente',3,5),
 (4,'prazo','pago','2026-12-29','2027-01-02','${G}','recorrente',4,5),
 (5,'prazo','pendente',NULL,'2027-01-03','${G}','parcelado',5,5),
 (6,'prazo','pendente',NULL,'2027-01-03','${B}','recorrente',1,1);
 SET ROLE authenticated; SELECT set_config('test.role','${role}',false);`);
 expect((await q(`SELECT encerrar_recorrencia_despesa('${G}','2026-12-31') n`))[0].n).toBe(2);
 expect((await q(`SELECT valor::int FROM despesas ORDER BY valor`)).map(r=>r.valor)).toEqual([1,4,5,6]);
 expect((await q(`SELECT encerrar_recorrencia_despesa('${G}','2026-12-31') n`))[0].n).toBe(0);
 await db.exec('RESET ROLE');
});
it.each(['trabalhador','cliente','sindico'])('%s não encerra recorrências',async(role)=>{
 await reset();await db.exec(`SET ROLE authenticated;SELECT set_config('test.role','${role}',false)`);
 await expect(db.exec(`SELECT encerrar_recorrencia_despesa('${G}',CURRENT_DATE)`)).rejects.toThrow('Sem permissão');await db.exec('RESET ROLE');
});
it('RLS impede diretor de encerrar despesas de outra empresa',async()=>{
 await reset();await db.exec(`INSERT INTO despesas(empresa_id,valor,tipo_pagamento,status,data_vencimento,grupo_id,grupo_tipo,grupo_numero,grupo_total) VALUES('${B}',9,'prazo','pendente',CURRENT_DATE,'${G}','recorrente',1,1);SET ROLE authenticated`);
 expect((await q(`SELECT encerrar_recorrencia_despesa('${G}',CURRENT_DATE) n`))[0].n).toBe(0);await db.exec('RESET ROLE');expect((await q(`SELECT count(*)::int n FROM despesas`))[0].n).toBe(1);
});
it.each(['admin','super_admin'])('%s vê apenas sua empresa em todos os centros e agregações',async(role)=>{
 await reset();await db.exec(`INSERT INTO receitas(id,obra_id,empresa_id,descricao) VALUES('${A}','${A}','${A}','A'),('${B}','${B}','${B}','B');
 INSERT INTO parcelas(receita_id,valor,data_vencimento,data_recebimento,empresa_id) VALUES('${A}',100,'2026-12-01','2026-12-02','${A}'),('${B}',999,'2026-12-01','2026-12-02','${B}');
 INSERT INTO despesas(obra_id,empresa_id,valor,status,data,data_pagamento) VALUES('${A}','${A}',10,'pago','2026-12-01','2026-12-02'),('${B}','${B}',900,'pago','2026-12-01','2026-12-02');
 SET ROLE authenticated;SELECT set_config('test.role','${role}',false)`);
 const j=await overview();expect(j.kpis).toMatchObject({recebido:100,pago:10,saldo_periodo:90});
 expect(j.mensal[11].entradas).toBe(100);expect(j.mensal[11].saidas).toBe(10);expect(j.projecao.saldo_atual).toBe(90);
 expect(j.receitas_categoria[0].total).toBe(100);expect(j.despesas_categoria[0].total).toBe(10);expect(j.margem_obras.map(r=>r.obra_id)).toEqual([A]);
 expect((await overview(B)).kpis.recebido).toBe(0);expect((await overview(B)).margem_obras).toEqual([]);expect((await overview('administrativo')).margem_obras).toEqual([]);
 expect(Object.keys(j).sort()).toEqual(['kpis','mensal','projecao','despesas_categoria','receitas_categoria','margem_obras'].sort());await db.exec('RESET ROLE');
});
it('sem empresa recusa a visão geral',async()=>{
 await reset();await db.exec(`SELECT set_config('test.sem_empresa','sim',false)`);await expect(overview()).rejects.toThrow('Usuário sem empresa vinculada.');
});
const args=(parcels,key='NULL')=>`NULL,'rpc',100,'avista',NULL,'${JSON.stringify(parcels)}',${key},'Cliente','123.456.789-01',NULL`;
it('parcela única pode nascer recebida com data e forma e permanece idempotente',async()=>{
 await reset();await db.exec('BEGIN');const a=args([{valor:100,data_vencimento:'2026-12-31'}],`'${G}'`);
 const id=(await q(`SELECT criar_receita_com_parcelas(${a},'2026-12-29','pix') id`))[0].id;
 expect((await q(`SELECT status,data_recebimento::text,forma_pagamento FROM parcelas WHERE receita_id='${id}'`))[0]).toEqual({status:'recebido',data_recebimento:'2026-12-29',forma_pagamento:'pix'});
 expect((await q(`SELECT criar_receita_com_parcelas(${a},'2026-12-30','dinheiro') id`))[0].id).toBe(id);
 expect((await q(`SELECT count(*)::int n FROM parcelas`))[0].n).toBe(1);
 expect((await q(`SELECT current_setting('app.parcelas_manuais') v`))[0].v).toBe('off');await db.exec('COMMIT');
});
it('chamada antiga mantém parcela pendente e identificação do cliente',async()=>{
 await reset();const id=(await q(`SELECT criar_receita_com_parcelas(${args([{valor:100,data_vencimento:'2026-12-31'}])}) id`))[0].id;
 expect((await q(`SELECT status,data_recebimento,forma_pagamento FROM parcelas WHERE receita_id='${id}'`))[0]).toEqual({status:'pendente',data_recebimento:null,forma_pagamento:null});
 expect((await q(`SELECT cliente_documento FROM receitas WHERE id='${id}'`))[0].cliente_documento).toBe('12345678901');
});
it('múltiplas parcelas não nascem recebidas mesmo com data informada',async()=>{
 await reset();await q(`SELECT criar_receita_com_parcelas(${args([{valor:40,data_vencimento:'2026-12-31'},{valor:60,data_vencimento:'2027-01-31'}])},'2026-12-29','pix')`);
 expect((await q(`SELECT status,data_recebimento,forma_pagamento FROM parcelas`))).toEqual([{status:'pendente',data_recebimento:null,forma_pagamento:null},{status:'pendente',data_recebimento:null,forma_pagamento:null}]);
});
it('preserva validação de soma e rollback sem parcelas extras',async()=>{
 await reset();await expect(q(`SELECT criar_receita_com_parcelas(${args([{valor:90,data_vencimento:'2026-12-31'}])},'2026-12-29','pix')`)).rejects.toThrow('A soma das parcelas');
 expect((await q(`SELECT count(*)::int n FROM receitas`))[0].n).toBe(0);expect((await q(`SELECT count(*)::int n FROM parcelas`))[0].n).toBe(0);
});
it('novas funções invoker, sem execução anônima e sem sobrecarga ambígua',async()=>{
 await reset();expect((await q(`SELECT prosecdef FROM pg_proc WHERE proname IN ('encerrar_recorrencia_despesa','criar_receita_com_parcelas','financeiro_visao_geral')`)).every(r=>r.prosecdef===false)).toBe(true);
 expect((await q(`SELECT count(*)::int n FROM pg_proc WHERE proname='criar_receita_com_parcelas'`))[0].n).toBe(1);
 await db.exec('SET ROLE anon');await expect(q(`SELECT encerrar_recorrencia_despesa('${G}',CURRENT_DATE)`)).rejects.toThrow('permission denied');await db.exec('RESET ROLE');
});
