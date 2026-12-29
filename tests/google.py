"""Run against the production build served on localhost:4173. No real credentials."""
import json
from playwright.sync_api import sync_playwright
files={}
def mock(route):
    req=route.request
    url=req.url
    if 'accounts.google.com/gsi' in url:
        return route.fulfill(content_type='application/javascript',body="""window.google={accounts:{oauth2:{initTokenClient:({callback})=>({requestAccessToken:()=>callback({access_token:'fake',expires_in:3600})})}}}""")
    if 'googleapis.com' not in url:
        return route.continue_()
    if 'userinfo' in url:
        data={'sub':'1','email':'unit@example.org'}
    elif 'people.googleapis' in url:
        assert req.method=='GET' and 'biographies' not in url
        data={'connections':[{'resourceName':'people/abc','names':[{'displayName':'Test Person'}]}]}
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
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    for restore in [False,True]:
        p=browser.new_page()
        p.set_default_timeout(4000)
        p.route('**/*',mock)
        p.on('pageerror',lambda e: print(e))
        p.goto('http://localhost:4173/')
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
            click('Settings')
            click('Import Google Contacts')
            p.locator('form').wait_for(state='hidden')
            click('Add note')
            p.fill('textarea','private note')
            click('Save')
            click('Settings')
            click('Sync now')
            p.get_by_text('Drive synced',exact=True).wait_for()
            p.wait_for_function("!localStorage.pcDirty")
        else:
            p.get_by_text('private note').wait_for()
        assert 'private note' not in str(files)
        p.close()
    assert len(files)==2
    print('Two-device Drive restore and read-only import passed')
