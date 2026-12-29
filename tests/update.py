"""Simulate a Pages release while the installed application is open."""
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
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    p = browser.new_context().new_page()
    p.set_default_timeout(7000)
    p.goto(f'http://127.0.0.1:{server.server_port}/power-contacts/')
    p.wait_for_function('!!navigator.serviceWorker.controller')
    def click(label):
        p.get_by_text(label,exact=True).filter(visible=True).last.click()
    click('Get started')
    for field in p.locator('input[type=password]').all():
        field.fill('test update vault')
    click('Start on this device')
    click('Add a contact')
    p.fill('input[name=name]', 'Update test')
    click('Save contact')
    p.reload()
    p.fill('input[name=pass]', 'test update vault')
    p.get_by_label('Keep me unlocked').check()
    click('Unlock')
    p.get_by_text('Update test',exact=True).first.wait_for()
    p.get_by_title('Edit Phone').click()
    p.fill('input[aria-label=Phone]', '+358401234567')
    p.get_by_text('Contact details',exact=True).click()
    p.locator('.whatsapp').wait_for()
    ctx=p.context
    url=p.url
    p.close()
    p=ctx.new_page()
    p.set_default_timeout(7000)
    ctx.set_offline(True)
    p.goto(url)
    assert p.locator('.whatsapp').get_attribute('href')=='https://wa.me/358401234567'
    ctx.set_offline(False)
    click('Settings')
    click('Update app')
    p.get_by_text('You’re running the latest version.').wait_for()
    worker = site / 'sw.js'
    worker.write_text(worker.read_text().replace("const key='power-contacts-", "const key='power-contacts-new-"))
    page = site / 'index.html'
    page.write_text(page.read_text().replace('<title>Power Contacts', '<title>Updated Power Contacts'))
    click('Update app')
    p.wait_for_function("document.title.startsWith('Updated')")
    p.get_by_text('Update test',exact=True).first.wait_for()
    click('Settings')
    click('Lock vault')
    p.get_by_text('Unlock Power Contacts').wait_for()
    assert not p.get_by_label('Keep me unlocked').is_checked()
    assert p.title().startswith('Updated')
    p.fill('input[name=pass]', 'test update vault')
    click('Unlock')
    p.get_by_text('Update test', exact=True).first.wait_for()
    print('Cached build replaced, vault preserved')
    server.shutdown()
