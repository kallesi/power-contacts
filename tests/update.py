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
    p = browser.new_page()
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
    click('Settings')
    click('Update app')
    p.get_by_text('You’re running the latest version.').wait_for()
    worker = site / 'sw.js'
    worker.write_text(worker.read_text().replace("const key='power-contacts-", "const key='power-contacts-new-"))
    page = site / 'index.html'
    page.write_text(page.read_text().replace('<title>Power Contacts', '<title>Updated Power Contacts'))
    click('Update app')
    p.get_by_text('Unlock Power Contacts').wait_for()
    assert p.title().startswith('Updated')
    p.fill('input[name=pass]', 'test update vault')
    click('Unlock')
    p.get_by_text('Update test', exact=True).first.wait_for()
    print('Cached build replaced, vault preserved')
    server.shutdown()
