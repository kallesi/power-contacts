"""Run after npm run build. No real credentials."""
import json, os
worker=os.getenv("WORKER_TEST")
renewals=[]
from playwright.sync_api import sync_playwright
files={}
person={'resourceName':'people/abc','names':[{'displayName':'Test Person'}],'metadata':{'sources':[{'type':'CONTACT','etag':'revision'}]},'urls':[{'value':'https://linkedin.com/in/test-person'}],'phoneNumbers':[{'value':'040 1234567','canonicalForm':'+358401234567'}]}
person['emailAddresses']=[{'value':'remove@example.org'}]
contacts=[person]
writes=[]
deletions=[]
grants=[]
def mock(route):
    req=route.request
    url=req.url
    if 'accounts.google.com/gsi' in url:
        return route.fulfill(content_type='application/javascript',body="""window.google={accounts:{oauth2:{initCodeClient:({callback})=>({requestCode:()=>callback({code:'popup-code'})}),initTokenClient:({callback,scope})=>({requestAccessToken:()=>callback({scope,access_token:'mock-private-token',expires_in:3600})})}}}""")
    if 'workers.dev' in url:
        body=req.post_data_json
        assert worker and body['client']=='123-foo.apps.googleusercontent.com'
        if 'code' in body:
            assert body['code']=='popup-code'
            grants.append(1)
        else:
            assert body['ticket']=='opaque-device-ticket'
            renewals.append(1)
        return route.fulfill(json=dict(token='mock-private-token',ticket='opaque-device-ticket',expiresIn=3600,sub='1',email='unit@example.org'))
    if 'googleapis.com' not in url:
        return route.continue_()
    if 'userinfo' in url:
        grants.append(1)
        data={'sub':'1','email':'unit@example.org'}
    elif 'people.googleapis' in url:
        assert 'biographies' not in url
        if req.method=='DELETE':
            assert url=='https://people.googleapis.com/v1/people/abc:deleteContact'
            assert not req.post_data
            deletions.append(url)
            if len(deletions)==1:
                return route.fulfill(status=403,json={})
            contacts.remove(person)
            return route.fulfill(status=204,body='')
        if req.method=='GET':
            if 'people/xyz?' in url:
                return route.fulfill(status=404,json={})
            data={'connections':contacts} if 'connections?' in url else person
        else:
            body=json.loads(req.post_data)
            assert 'private note' not in req.post_data
            writes.append(req.method)
            if req.method=='PATCH' and 'updatePersonFields=emailAddresses&' in url:
                assert body['emailAddresses']==[]
                assert body['metadata']['sources'][0]['etag']=='revision'
                assert set(body)=={'emailAddresses','metadata'}
                person.pop('emailAddresses')
                data=person
            elif req.method=='PATCH':
                assert 'updatePersonFields=names,phoneNumbers&' in url
                assert body['phoneNumbers'][0]['value']=='+358409876543'
                person['phoneNumbers']=[{'value':'+358409876543'}]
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
        def sync_in_settings(action):
            click(action)
            panel=p.get_by_role('dialog', name='Settings', exact=True)
            panel.get_by_text('Google synced', exact=True).wait_for()
            assert panel.locator('.authBadge').inner_text()=='Signed in'
            panel.get_by_title('Close', exact=True).click()
            panel.wait_for(state='hidden')
        click('Get started')
        click('Set up Google sync')
        p.fill('input[name=client]','123-foo.apps.googleusercontent.com')
        if worker:
            p.fill('input[name=worker]','https://auth.personal.workers.dev')
        click('Save client ID')
        p.locator('input[name=pass]').wait_for()
        for field in p.locator('input[type=password]').all():
            field.fill('example passphrase')
        click('Open existing Drive vault' if restore else 'Continue with Google')
        p.locator('form').wait_for(state='hidden')
        if not restore:
            assert p.locator('.linkedin').get_attribute('href')=='https://www.linkedin.com/in/test-person'
            assert p.locator('.whatsapp').get_attribute('href')=='https://wa.me/358401234567'
            p.get_by_title('Edit Phone').click()
            p.fill('input[aria-label=Phone]', '+358409876543')
            p.get_by_title('Save Phone').click()
            p.locator('a[href="tel:+358409876543"]').wait_for()
            assert '040 1234567' in p.locator('.fieldDiff[data-field=phone]').inner_text()
            person['phoneNumbers'][0]['value']='040 2222222'
            p.locator('.googleTrigger').click()
            assert p.locator('.syncSummary button b').inner_text()=='1'
            assert not p.locator('.prefGroup').count()
            p.locator('.syncSummary button').click()
            assert p.locator('.line').count()==1
            click('All contacts')
            click('Add note')
            p.fill('textarea','private note')
            click('Save')
            p.locator('.nameButton').click()
            p.fill('[aria-label="Contact name"]','New Name')
            p.get_by_title('Save name').click()
            click('Settings')
            sync_in_settings('Sync now')
            assert p.locator('.nameButton').inner_text()=='New Name'
            assert p.locator('.whatsapp').get_attribute('href')=='https://wa.me/358409876543'
            assert 'Both changed' in p.locator('.fieldDiff[data-field=phone]').inner_text()
            assert 'Edited locally' in p.locator('.fieldDiff[data-field=name]').inner_text()
            click('Save to Google')
            assert not p.locator('input[value=phone]').is_checked()
            p.locator('input[value=phone]').check()
            assert writes==[]
            click('Update Google contact')
            p.locator('form').wait_for(state='hidden')
            assert not p.locator('.fieldDiff').count()
            p.get_by_title('Edit Email').click()
            p.fill('input[aria-label=Email]', '')
            p.get_by_title('Save Email').click()
            p.locator('.fieldDiff[data-field=email]').wait_for()
            click('Save to Google')
            p.get_by_text('Remove from Google Contacts',exact=True).wait_for()
            assert not p.locator('input[value=email]').is_checked()
            click('Update Google contact')
            p.get_by_text('Choose a field to save.').wait_for()
            assert writes==['PATCH']
            p.locator('input[value=email]').check()
            click('Update Google contact')
            p.locator('form').wait_for(state='hidden')
            assert not p.locator('.fieldDiff').count()
            p.get_by_title('New contact').click()
            p.fill('input[name=name]','Z Local')
            click('Save contact')
            click('Save to Google')
            click('Create Google contact')
            p.locator('form').wait_for(state='hidden')
            click('Settings')
            sync_in_settings('Sync now')
            assert p.locator('.line').count()==2
            assert writes==['PATCH','PATCH','POST']
            assert len(grants)==1
            assert 'mock-private-token' not in p.evaluate('JSON.stringify(localStorage)')
            p.close()
            p=ctx.new_page()
            p.set_default_timeout(7000)
            p.goto(url)
            for update in (False, True):
                if update:
                    sw_file = site / 'sw.js'
                    sw_file.write_text(sw_file.read_text().replace("const key='power-contacts-", "const key='power-contacts-new-"))
                    click('Settings')
                    click('Update app')
                p.get_by_text('Unlock Power Contacts').wait_for()
                if worker:
                    p.evaluate('''() => {const now=Date.now; Date.now=()=>now()+7200000}''')
                p.fill('input[name=pass]','example passphrase')
                click('Unlock')
                click('Settings')
                sync_in_settings('Sync now')
                assert len(grants)==1
            click('Settings')
            assert p.locator('.authBadge').inner_text()=='Signed in'
            assert p.locator('.userEmail').inner_text()=='unit@example.org'
            if worker:
                assert len(renewals)==1
                assert 'opaque-device-ticket' not in p.evaluate('JSON.stringify(localStorage)')
                click('Sign out')
                p.get_by_text('Google signed out on this device. Your vault is unchanged.',exact=True).wait_for()
            else:
                p.evaluate("() => {const now=Date.now; Date.now=()=>now()+7200000}")
                p.get_by_title('Close').last.click()
                click('Settings')
            assert p.locator('.authBadge').inner_text()=='Signed out'
            assert not p.locator('.userEmail').count()
            assert not p.get_by_text('Sign out',exact=True).count()
            p.reload()
            if not worker:
                p.evaluate("() => {const now=Date.now; Date.now=()=>now()+7200000}")
            p.fill('input[name=pass]','example passphrase')
            click('Unlock')
            click('Settings')
            sync_in_settings('Sign in with Google')
            assert len(grants)==2
        else:
            p.get_by_text('private note').wait_for()
            assert len(grants)==3
            p.get_by_title('New contact').click()
            p.fill('input[name=name]','Local friend')
            p.fill('input[name=email]','match@example.org')
            p.fill('input[name=phone]','12345')
            click('Save contact')
            p.locator('form').wait_for(state='hidden')
            contacts.pop()
            person['addresses']=[{'city':'Paris'}]
            contacts.extend([{'resourceName':'people/new','names':[{'displayName':'Brand New'}]},
                {'resourceName':'people/dup','names':[{'displayName':'Remote friend'}],'emailAddresses':[{'value':'match@example.org'}],'phoneNumbers':[{'value':'45678'}]}])
            p.reload()
            p.fill('input[name=pass]','example passphrase')
            click('Unlock')
            p.locator('.line').filter(has_text='Brand New').wait_for(timeout=10000)
            click('Settings')
            p.locator('.reviewChanges').click()
            def tab(label):
                p.locator('.syncTabs button').filter(has_text=label).click()
            for width in [320,390,1280]:
                p.set_viewport_size(dict(width=width,height=760))
                assert p.locator('.syncCenter').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            tab('Duplicates')
            p.on('dialog',lambda d:d.accept())
            click('Link')
            tab('Conflicts')
            click('Select all')
            click('Use Google (2)')
            p.locator('.reviewCard').first.wait_for(state='hidden')
            tab('Missing')
            click('Archive locally')
            tab('Archived')
            click('Restore')
            tab('Missing')
            click('Recreate on Google')
            click('Create Google contact')
            p.locator('form').wait_for(state='hidden')
            click('Settings')
            sync_in_settings('Sync now')
            assert p.locator('.line').count()==4
            assert writes==['PATCH','PATCH','POST','POST']
            def delete_dialog(name):
                p.locator('.line').filter(has_text=name).click()
                click('Edit all details')
                click('Delete contact')
                dialog=p.locator('dialog.deleteBox')
                dialog.wait_for()
                assert not dialog.get_by_role('checkbox').is_checked()
                return dialog
            d=delete_dialog('Brand New')
            d.get_by_text('Cancel').click()
            assert p.locator('form').is_visible()
            click('Delete contact')
            click('Delete from Power Contacts only')
            p.locator('form').wait_for(state='hidden')
            assert not deletions
            click('Settings')
            sync_in_settings('Sync now')
            assert not p.locator('.line').filter(has_text='Brand New').count()
            d=delete_dialog('New Name')
            assert 'unit@example.org' in d.inner_text()
            p.set_viewport_size(dict(width=320,height=640))
            assert d.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            d.get_by_role('checkbox').check()
            click('Delete from both')
            d.get_by_role('alert').wait_for()
            assert p.locator('.line').filter(has_text='New Name').count()==1
            click('Delete from both')
            p.locator('form').wait_for(state='hidden')
            assert len(deletions)==2 and person not in contacts
            click('Settings')
            sync_in_settings('Sync now')
            assert p.locator('.line').count()==2


        assert 'private note' not in str(files)
        assert 'mock-private-token' not in str(files)
        p.close()
    assert len(files)==2
    server.shutdown()
    print('Restart, update, sign out, two-device Drive restore and reviewed Google contact updates and creation passed')
