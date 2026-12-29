import asyncio,json,re
from pathlib import Path
from urllib.request import urlopen
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080'
ROOT=Path(__file__).parent
expect.set_options(timeout=15000)
def served(path): return urlopen(BASE+path).read().decode()
def imp(source,package): return re.search(r'from "([^"]*'+package+r'[^\"]*)"',source).group(1)
async def main():
 mainjs=served('/src/main.tsx'); finance=served('/src/pages/Financeiro.tsx'); query=served('/src/features/financeiro/hooks/useReceitas.ts')
 react=imp(finance,'react__');dom=imp(mainjs,'react-dom_client');router=imp(finance,'react-router-dom');rq=imp(query,'react-query')
 js=f'''import React from '{react}';import {{createRoot}} from '{dom}';import {{BrowserRouter}} from '{router}';import {{QueryClient,QueryClientProvider}} from '{rq}';import {{AuthContext}} from '/src/contexts/authContextObject.ts';import Financeiro from '/src/pages/Financeiro.tsx';import '/src/index.css';
 const auth={{user:{{id:'test-user'}},role:'admin',empresaId:'e',isAdmin:true,isSuperAdmin:false,loading:false,hasCheckedEmpresa:true}};
 createRoot(document.getElementById('root')).render(React.createElement(BrowserRouter,null,React.createElement(QueryClientProvider,{{client:new QueryClient({{defaultOptions:{{queries:{{retry:false}}}}}})}},React.createElement(AuthContext.Provider,{{value:auth}},React.createElement(Financeiro)))));'''
 html=served('/');html=re.sub(r'<script type="module" src="/src/main.tsx"></script>',f'<script type="module">{js}</script>',html)
 def receipt(i,desc,total,n):return dict(id=i,obra_id=None,empresa_id='e',descricao=desc,valor_total=total,forma_pagamento='pix',numero_parcelas=n,observacoes=None,categoria_id='cat',cliente_nome='Cliente Brasil',cliente_documento='52998224725',obras=None,parcelas=[{'valor':total}])
 receipts=[receipt('r1','Assessoria mensal',100,1),receipt('r2','Contrato parcelado',300,3),receipt('r3','Serviço recebido',80,1)]
 def parcela(i,r,v,num,paid=None):return dict(id=i,receita_id=r['id'],empresa_id='e',numero_parcela=num,valor=v,data_vencimento='2026-12-01',data_recebimento=paid,forma_pagamento='pix',status='recebido' if paid else 'pendente',receitas={**r,'financeiro_categorias':{'nome':'Serviços'}})
 ps=[parcela('p1',receipts[0],100,1),parcela('p2',receipts[1],100,1),parcela('p22',receipts[1],100,2),parcela('p23',receipts[1],100,3),parcela('p3',receipts[2],80,1,'2026-12-02')]
 calls=[];errors=[]
 async def rest(route):
  req=route.request;url=req.url
  if '/rpc/editar_receita_parcela_unica' in url:
   values=req.post_data_json;calls.append(values)
   p=next(p for p in ps if p['id']==values['_parcela_id']);r=next(r for r in receipts if r['id']==p['receita_id']);p['valor']=values['_valor'];p['data_vencimento']=values['_data_vencimento'];r['valor_total']=values['_valor'];r['descricao']=values['_descricao'];p['receitas']={**r,'financeiro_categorias':{'nome':'Serviços'}}
   await route.fulfill(status=200,body='null',content_type='application/json');return
  if req.method not in ['GET','HEAD']: await route.fulfill(status=200,body='[]',content_type='application/json');return
  table=url.split('/rest/v1/')[1].split('?')[0]
  if table=='receitas':data=receipts
  elif table=='parcelas':
   data=ps
   if 'receita_id=eq.' in url:data=[p for p in ps if p['receita_id']==url.split('receita_id=eq.')[1].split('&')[0]]
   if 'offset=500' in url:data=[]
  elif table=='financeiro_categorias':data=[dict(id='cat',empresa_id='e',tipo='receita',nome='Serviços',grupo='receita',codigo='servicos',ordem=1,ativo=True)]
  else:data=[]
  offset=re.search(r'(?:[?&])offset=(\d+)',url)
  if offset and int(offset.group(1))>0:data=[]
  await route.fulfill(status=200,body=json.dumps(data),content_type='application/json')
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(headless=True);ctx=await browser.new_context(viewport={'width':1280,'height':1800})
  await ctx.route('**/rest/v1/**',rest)
  await ctx.route('**/__editar_recebivel*',lambda route:route.fulfill(body=html,content_type='text/html'))
  page=await ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m:print('CONSOLE ERROR:',m.text) if m.type=='error' else None)
  try:
   await page.goto(BASE+'/__editar_recebivel?aba=receber',wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='Assessoria mensal',exact=True).filter(visible=True)).to_be_visible()
   await page.get_by_role('button',name='Assessoria mensal',exact=True).filter(visible=True).click()
   d=page.get_by_role('dialog',name='Editar recebível',exact=True);await expect(d).to_be_visible()
   await expect(d.get_by_label('Valor (R$)',exact=True)).to_have_value('100')
   await expect(d.get_by_text('Cliente: Cliente Brasil',exact=True)).to_be_visible()
   await d.get_by_label('Valor (R$)',exact=True).fill('150');await d.get_by_role('button',name='Salvar alterações',exact=True).click()
   await expect(d).not_to_be_visible();await expect(page.get_by_role('row').filter(has_text='Assessoria mensal').filter(visible=True)).to_contain_text('150,00')
   assert calls[-1]['_valor']==150
   print('check 1 ok: única abre recebível e grava pela função')
   await page.get_by_role('button',name='Contrato parcelado — parcela 1/3',exact=True).filter(visible=True).click()
   normal=page.get_by_role('dialog',name='Editar Parcela',exact=True);await expect(normal).to_be_visible();await expect(normal).to_contain_text('Máximo permitido para esta parcela:');await expect(normal).to_contain_text('R$ 100,00');await expect(normal).to_contain_text('Para mudar o valor total do contrato, use Abrir contrato.')
   await normal.get_by_role('button',name='Close',exact=True).click();print('check 2 ok: múltipla mantém limite e dica')
   await page.get_by_role('button',name='Ações: Assessoria mensal',exact=True).filter(visible=True).click();await page.get_by_role('menuitem',name='Abrir contrato',exact=True).click()
   await expect(page.get_by_role('button',name='Contratos',exact=True)).to_have_attribute('aria-pressed','true');await expect(page.locator('[data-parcela-id="p1"]').filter(visible=True)).to_have_class(re.compile('ring-2'))
   print('check 3 ok: menu abre contrato com destaque')
   await page.get_by_role('button',name='Parcelas',exact=True).click();await page.get_by_role('button',name='Todas (5)',exact=True).click()
   await page.get_by_role('button',name='Serviço recebido',exact=True).filter(visible=True).click()
   await expect(d).to_contain_text('Esta parcela já foi recebida. O valor recebido também será corrigido.')
   await d.get_by_label('Valor (R$)',exact=True).fill('90');await d.get_by_role('button',name='Salvar alterações',exact=True).click()
   confirm=page.get_by_role('alertdialog',name='Corrigir parcela recebida?',exact=True);await expect(confirm).to_be_visible();assert len(calls)==1
   await confirm.get_by_role('button',name='Confirmar correção',exact=True).click();await expect(confirm).not_to_be_visible();await expect(d).not_to_be_visible();await expect(page.get_by_role('row').filter(has_text='Serviço recebido').filter(visible=True)).to_contain_text('90,00');assert calls[-1]['_valor']==90
   print('check 4 ok: recebida exige confirmação antes de gravar')
   await page.get_by_role('button',name='Assessoria mensal',exact=True).filter(visible=True).click();await d.get_by_role('button',name='Editar cliente',exact=True).click();await expect(page.get_by_role('dialog',name='Editar Receita',exact=True)).to_be_visible();await page.get_by_role('dialog',name='Editar Receita',exact=True).get_by_role('button',name='Close',exact=True).click()
   print('check 5 ok: editar cliente usa diálogo existente')
   await page.set_viewport_size({'width':390,'height':844});await page.get_by_role('button',name='Ações: Assessoria mensal',exact=True).filter(visible=True).click();await page.get_by_role('menuitem',name='Editar',exact=True).click();await expect(d).to_be_visible();await expect(d).to_have_css('opacity','1');await page.screenshot(path=str(ROOT/'mobile.png'))
   print('check 6 ok: menu e edição no celular');assert not errors,errors
  except Exception:
   print('FAILED at',page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(ROOT/'failure.png'));raise
  finally:await browser.close()
asyncio.run(main())
