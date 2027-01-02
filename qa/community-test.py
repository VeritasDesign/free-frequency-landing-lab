from playwright.sync_api import sync_playwright
from pathlib import Path
import threading, http.server, functools
root=Path(__file__).parent.parent/'site'
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(srv.server_port)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=__import__('shutil').which('google-chrome') or __import__('shutil').which('chromium'),headless=True,args=['--no-sandbox'])
 for width in (320,390,768,1024,1440):
  page=browser.new_page(viewport={'width':width,'height':880})
  page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
  for skin in ('workshop','frequency','pirate'):
   page.goto(base+'/_baseline_test.html',wait_until='domcontentloaded')
   page.locator('.skinPicker button[data-skin='+skin+']').click()
   def nav():
    return page.evaluate("""()=>({height:document.querySelector('nav').getBoundingClientRect().height,width:document.documentElement.scrollWidth,rows:[...new Set([...document.querySelectorAll('.links a')].map(a=>Math.round(a.getBoundingClientRect().top)))],main:document.querySelector('main')?.innerHTML})""")
   old=nav()
   page.goto(base+'/',wait_until='domcontentloaded')
   new=nav()
   assert new['height']<=old['height']+1,(width,skin,old['height'],new['height'])
   assert len(new['rows'])==1,(width,skin,new['rows'])
   assert new['width']<=max(width,old['width']),(width,skin,new['width'])
   assert page.locator('body').get_attribute('data-skin')==skin
   page.get_by_role('link',name='Community',exact=True).click()
   page.wait_for_url('**/community/')
   assert page.get_by_role('heading',name='Technology for good.').is_visible()
   assert page.locator('body').get_attribute('data-skin')==skin
   assert page.evaluate('document.documentElement.scrollWidth')<=width
   page.get_by_text('Tell us what you need',exact=False).click()
   page.get_by_label('Business or organization').fill('QA test')
   page.get_by_label('Town or community').fill('Test town')
   page.get_by_label('What do you need help with?').fill('A site & records')
   assert page.locator('#request-form').evaluate('(f)=>f.checkValidity()')
   assert page.locator('a.email').get_attribute('href')=='mailto:contact@frequencyengine.com?subject=Community%20help%20request'
   assert page.get_by_role('button',name='Open email draft').is_visible()
   assert page.evaluate("communityMailto('QA test','Test town','A site & records')") .endswith("A%20site%20%26%20records")
   page.get_by_role('link',name='← Home').click()
   page.wait_for_url(base+'/')
   print('PASS',width,skin,'nav height',old['height'],'→',new['height'],flush=True)
  page.close()
 browser.close()
srv.shutdown()
