"""Run after npm run build. Report changes in document coordinates in CSS px."""
import functools, http.server, os, shutil, threading
from playwright.sync_api import sync_playwright

server = http.server.ThreadingHTTPServer(("127.0.0.1",0),
    functools.partial(http.server.SimpleHTTPRequestHandler,directory="dist"))
threading.Thread(target=server.serve_forever,daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
def top(selector):
    return p.locator(selector).first.evaluate("e=>e.getBoundingClientRect().top+scrollY")
def choose(name):
    p.get_by_text(name,exact=True).filter(visible=True).first.click()
    p.wait_for_timeout(50)
def spread(*values):
    return max(values)-min(values)
worst=0
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium') or shutil.which('google-chrome'))
    print(browser.version,'width height scale role | install role name validation title faces')
    for w,h,scale in [(424,924,100),(375,812,100),(320,568,100),(320,568,200)]:
        for role in ['Родитель','Ребёнок']:
            p=browser.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
            p.set_default_timeout(3000)
            p.goto(url)
            p.evaluate(f'document.documentElement.style.fontSize="{scale}%"')
            a=top('.choice')
            choose('iPhone')
            b=top('.choice')
            choose('Android')
            install=spread(a,b,top('.choice'))
            choose('Продолжить в браузере')
            choices=[]; names=[]
            for option in ['Родитель','Ребёнок','Родитель',role]:
                choose(option)
                choices.append(top('.choice'))
                names.append(top('#name'))
            choose('Начать')
            validation=spread(names[-1],top('#name'))
            p.fill('#name','Тест')
            choose('Начать')
            titles=[top('h1')]; faces=[top('.face')]
            p.locator('.face').first.click()
            p.locator('.detail').first.wait_for()
            titles.append(top('h1')); faces.append(top('.face'))
            p.locator('.detail').first.click()
            p.locator('[aria-checked=true]').wait_for()
            titles.append(top('h1')); faces.append(top('.face'))
            result=[install,spread(*choices),spread(*names),validation,spread(*titles),spread(*faces)]
            print(w,h,scale,role,*result,flush=True)
            worst=max(worst,*result)
            p.close()
    browser.close()
server.shutdown()
assert worst==0,worst
