import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, beforeEach, it, expect } from 'vitest';
const db = new PGlite();
const E='00000000-0000-0000-0000-000000000001',R='00000000-0000-0000-0000-000000000002',P='00000000-0000-0000-0000-000000000003',OTHER='00000000-0000-0000-0000-000000000004';
const call=()=>db.query(`SELECT ajustar_total_receita_ao_parcelado('${R}') AS total`);
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT '${E}'::uuid$$;
 CREATE FUNCTION has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$SELECT $2=coalesce(nullif(current_setting('test.role',true),''),'admin')$$;
 CREATE FUNCTION get_user_empresa_id(uuid) RETURNS uuid LANGUAGE sql AS $$SELECT '${E}'::uuid$$;
 CREATE TABLE receitas(id uuid PRIMARY KEY, empresa_id uuid, valor_total numeric, descricao text);
 CREATE TABLE parcelas(id uuid PRIMARY KEY, receita_id uuid REFERENCES receitas(id), valor numeric, data_recebimento date);
 GRANT SELECT,UPDATE ON receitas,parcelas TO authenticated;`);
 const sql=readFileSync('drizzle/migrations/0009_parcelas_manuais_e_travas.sql','utf8');
 await db.exec(sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.validar_soma_parcelas')));
 await db.exec(readFileSync('drizzle/migrations/0032_ajustar_total_receita_ao_parcelado.sql','utf8'));
});
beforeEach(async()=>{
 await db.exec(`RESET ROLE; SELECT set_config('test.role','admin',false); DELETE FROM parcelas; DELETE FROM receitas;
 INSERT INTO receitas VALUES('${R}','${E}',12500,'Contrato'); INSERT INTO parcelas VALUES('${P}','${R}',11300,'2026-12-02'); SET ROLE authenticated;`);
});
afterAll(()=>db.close());
it.each(['admin','super_admin'])('%s reduz 12.500 para 11.300 sem modificar a parcela recebida',async role=>{
 await db.exec(`SELECT set_config('test.role','${role}',false)`);
 expect((await call()).rows[0]).toEqual({total:'11300'});
 expect((await db.query('SELECT valor_total,descricao FROM receitas')).rows[0]).toEqual({valor_total:'11300',descricao:'Contrato'});
 expect((await db.query('SELECT valor,data_recebimento::text FROM parcelas')).rows[0]).toEqual({valor:'11300',data_recebimento:'2026-12-02'});
});
it('soma todas as parcelas, recebidas e pendentes',async()=>{
 await db.exec(`RESET ROLE; INSERT INTO parcelas VALUES('${OTHER}','${R}',500,NULL); SET ROLE authenticated;`);
 expect((await call()).rows[0]).toEqual({total:'11800'});
});
it('recusa quando não há saldo e não modifica o total',async()=>{
 await call(); await expect(call()).rejects.toThrow('Não há saldo a ajustar.');
 expect((await db.query('SELECT valor_total FROM receitas')).rows[0].valor_total).toBe('11300');
});
it.each(['trabalhador','sindico','cliente'])('recusa %s',async role=>{
 await db.exec(`SELECT set_config('test.role','${role}',false)`); await expect(call()).rejects.toThrow('Sem permissão');
 expect((await db.query('SELECT valor_total FROM receitas')).rows[0].valor_total).toBe('12500');
});
it.each(['admin','super_admin'])('recusa outra empresa para %s',async role=>{
 await db.exec(`RESET ROLE; UPDATE receitas SET empresa_id='${OTHER}'; SET ROLE authenticated; SELECT set_config('test.role','${role}',false)`);
 await expect(call()).rejects.toThrow('na sua empresa');
});
it('mantém invoker e proíbe execução anônima',async()=>{
 expect((await db.query(`SELECT prosecdef,has_function_privilege('anon','ajustar_total_receita_ao_parcelado(uuid)','EXECUTE') AS anon FROM pg_proc WHERE proname='ajustar_total_receita_ao_parcelado'`)).rows[0]).toEqual({prosecdef:false,anon:false});
});
