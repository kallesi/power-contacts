"""Run after npm run build. No real credentials."""
import json
from playwright.sync_api import sync_playwright
files={}
person={'resourceName':'people/abc','names':[{'displayName':'Test Person'}],'metadata':{'sources':[{'type':'CONTACT','etag':'revision'}]},'urls':[{'value':'https://linkedin.com/in/test-person'}],'phoneNumbers':[{'value':'040 1234567','canonicalForm':'+358401234567'}]}
contacts=[person]
writes=[]
grants=[]
def mock(route):
    req=route.request
    url=req.url
    if 'accounts.google.com/gsi' in url:
        return route.fulfill(content_type='application/javascript',body="""window.google={accounts:{oauth2:{initTokenClient:({callback,scope})=>({requestAccessToken:()=>callback({scope,access_token:'mock-private-token',expires_in:3600})})}}}""")
    if 'googleapis.com' not in url:
        return route.continue_()
    if 'userinfo' in url:
        grants.append(1)
        data={'sub':'1','email':'unit@example.org'}
    elif 'people.googleapis' in url:
        assert 'biographies' not in url
        if req.method=='GET':
            data={'connections':contacts} if 'connections?' in url else person
        else:
            body=json.loads(req.post_data)
            assert 'private note' not in req.post_data
            writes.append(req.method)
            if req.method=='PATCH':
                assert 'updatePersonFields=names&' in url
                assert body['metadata']['sources'][0]['etag']=='revision'
                assert body['names'][0]['unstructuredName']=='New Name'
                person['names'][0]['displayName']='New Name'
                data=person
            else:
                assert 'createContact' in url and req.method=='POST'
                assert list(body)==['names']
                data={'resourceName':'people/xyz','names':[{'displayName':'Z Local'}]}
                contacts.append(data)
    elif 'uploadType=multipart' in url:
        parts=req.post_data.split('\r\n')
        i=str(len(files))
        files[i]=(json.loads(parts[3])['name'],json.loads(parts[7]))
        data={'id':i}
    elif 'uploadType=media' in url:
        i=url.split('?')[0].split('/')[-1]
        files[i]=(files[i][0],json.loads(req.post_data))
        data={'id':i}
    elif 'alt=media' in url:
        data=files[url.split('?')[0].split('/')[-1]][1]
    else:
        data={'files':[{'id':k,'name':v[0]} for k,v in files.items()]}
    route.fulfill(json=data)
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from functools import partial
from threading import Thread
from shutil import copytree
from playwright.sync_api import sync_playwright

with TemporaryDirectory() as temp, sync_playwright() as pw:
    site = copytree('dist', Path(temp) / 'power-contacts')
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=temp))
    Thread(target=server.serve_forever, daemon=True).start()

    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    for restore in [False,True]:
        ctx=browser.new_context()
        ctx.route('**/*',mock)
        p=ctx.new_page()
        p.set_default_timeout(4000)
        p.on('pageerror',lambda e: print(e))
        url=f'http://127.0.0.1:{server.server_port}/power-contacts/'
        p.goto(url)
        p.wait_for_function('!!navigator.serviceWorker.controller')
        def click(s):
            p.get_by_text(s,exact=True).filter(visible=True).last.click()
        click('Get started')
        click('Set up Google sync')
        p.fill('input[name=client]','123-foo.apps.googleusercontent.com')
        click('Save client ID')
        for field in p.locator('input[type=password]').all():
            field.fill('example passphrase')
        click('Open existing Drive vault' if restore else 'Continue with Google')
        p.locator('form').wait_for(state='hidden')
        if not restore:
            assert p.locator('.linkedin').get_attribute('href')=='https://www.linkedin.com/in/test-person'
            assert p.locator('.whatsapp').get_attribute('href')=='https://wa.me/358401234567'
            click('Add note')
            p.fill('textarea','private note')
            click('Save')
            p.locator('.nameButton').click()
            p.fill('[aria-label="Contact name"]','New Name')
            p.get_by_title('Save name').click()
            click('Settings')
            click('Sync now')
            p.locator('form').wait_for(state='hidden')
            assert p.locator('.nameButton').inner_text()=='New Name'
            click('Save to Google')
            assert writes==[]
            click('Update Google contact')
            p.locator('form').wait_for(state='hidden')
            p.get_by_title('New contact').click()
            p.fill('input[name=name]','Z Local')
            click('Save contact')
            click('Save to Google')
            click('Create Google contact')
            p.locator('form').wait_for(state='hidden')
            click('Settings')
            click('Sync now')
            p.locator('form').wait_for(state='hidden')
            assert p.locator('.line').count()==2
            assert writes==['PATCH','POST']
            assert len(grants)==1
            assert 'mock-private-token' not in p.evaluate('JSON.stringify(localStorage)')
            p.close()
            p=ctx.new_page()
            p.set_default_timeout(7000)
            p.goto(url)
            for update in (False, True):
                if update:
                    worker = site / 'sw.js'
                    worker.write_text(worker.read_text().replace("const key='power-contacts-", "const key='power-contacts-new-"))
                    click('Settings')
                    click('Update app')
                p.get_by_text('Unlock Power Contacts').wait_for()
                p.fill('input[name=pass]','example passphrase')
                click('Unlock')
                click('Settings')
                click('Sync now')
                p.locator('form').wait_for(state='hidden')
                assert len(grants)==1
            click('Settings')
            click('Sign out of Google on this device')
            p.reload()
            p.fill('input[name=pass]','example passphrase')
            click('Unlock')
            click('Settings')
            click('Sync now')
            p.locator('form').wait_for(state='hidden')
            assert len(grants)==2
        else:
            p.get_by_text('private note').wait_for()
            assert len(grants)==3
        assert 'private note' not in str(files)
        assert 'mock-private-token' not in str(files)
        p.close()
    assert len(files)==2
    server.shutdown()
    print('Restart, update, sign out, two-device Drive restore and reviewed Google contact updates and creation passed')
