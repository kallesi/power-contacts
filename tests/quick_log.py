"""Global quick logging on desktop and compact phone layouts."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(viewport=dict(width=1360,height=820),has_touch=True,reduced_motion="reduce")
    p.set_default_timeout(5000)
    p.goto('http://localhost:4173/')
    nav=p.locator('nav')
    dialog=p.get_by_role('dialog',name='Quick log')
    picker=dialog.get_by_role('combobox',name='Contact')
    assert not p.locator('main .quickLog').count()
    for section in ['Network','Calendar','Warmth','All contacts']:
        nav.get_by_text(section,exact=True).click()
        nav.get_by_title('Quick log').click()
        picker.wait_for()
        assert picker.evaluate('e=>e===document.activeElement')
        assert dialog.get_by_role('option').count()==15
        dialog.get_by_title('Close').click()
    nav.get_by_title('Quick log').click()
    picker.fill('elena')
    dialog.get_by_role('option').click()
    dialog.wait_for(state='hidden')
    assert p.locator('main .nameButton').inner_text()=='Amelia Chen'
    p.locator('.person').filter(has_text='Elena García').click()
    p.locator('main .tabs').get_by_text('Activity').click()
    assert p.locator('main .logRow').filter(has=p.get_by_text('Caught up',exact=True)).count()==1
    bar=p.locator('.bar')
    for w in [390,320]:
        p.set_viewport_size(dict(width=w,height=720))
        assert bar.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    bar.get_by_text('Network').tap()
    bar.get_by_title('Quick log').tap()
    picker.fill('andrew')
    dialog.get_by_role('option').tap()
    dialog.wait_for(state='hidden')
    assert p.locator('.hubNav').is_visible()
    bar.get_by_text('Contacts',exact=True).tap()
    p.locator('.person').filter(has_text='Andrew Baker').tap()
    p.locator('main .tabs').get_by_text('Activity').tap()
    assert p.locator('main .logRow').filter(has=p.get_by_text('Caught up',exact=True)).count()==1
    print('Global quick log, correct contact, direct save and compact navigation passed')
