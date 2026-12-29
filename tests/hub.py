"""Network workflow and simulated iPhone safe area."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    p.goto('http://localhost:4173/')
    p.set_default_timeout(4000)
    def hit(s):
        p.get_by_text(s,exact=True).filter(visible=True).last.click()
    def section(s):
        p.locator('.hubNav').get_by_text(s,exact=True).click()
    p.evaluate('document.documentElement.style.setProperty("--safe-top","59px")')
    p.locator('.directory header').wait_for()
    assert not p.locator('.top').is_visible()
    assert p.locator('.directory header').bounding_box()['y']==59
    def contact(label, text):
        field=p.get_by_role('combobox',name=label,exact=True)
        field.tap()
        field.fill(text)
        assert p.get_by_role('option').count()==1
        p.get_by_role('option').first.tap()
    hit('Amelia Chen')
    assert p.locator('.cover').bounding_box()['y']>=59
    hit('Paths')
    contact('To','daniel')
    assert p.locator('.cardPaths .chain .personLink').count()==4
    assert 'Amelia Chen' in p.locator('.cardPaths .chain .personLink').first.inner_text()
    for width in [320,390]:
        p.set_viewport_size({'width':width,'height':844})
        assert p.locator('.cardPaths').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.go_back()
    hit('Network')
    section('Introductions')
    p.locator('.ideas button.outline').first.click()
    card=p.locator('.tracked').filter(has_text='Amelia Chen')
    assert card.locator('.primary').is_disabled()
    card.locator('.picks button').first.click()
    assert card.locator('.primary').is_disabled()
    card.locator('.picks button').last.click()
    card.locator('.primary').click()
    hit('Show history')
    card.get_by_text('Plan a follow-up').click()
    assert 'Clara' in p.locator('textarea').input_value()
    hit('Save')
    section('Paths')
    assert not p.locator('.orbit, select').count()
    contact('From','amelia')
    contact('To','clara')
    assert p.locator('.chain .personLink').count()==2
    contact('To','daniel')
    assert p.locator('.chain .personLink').count()==4
    hit('Record link')
    p.get_by_text('Connected',exact=True).wait_for()
    assert p.locator('.chain .personLink').count()==2
    p.on('dialog',lambda d:d.accept())
    hit('Remove link')
    assert p.locator('.chain .personLink').count()==4
    section('Outreach')
    p.get_by_role('combobox',name="Weekly goal").click()
    p.get_by_role('option',name='10',exact=True).click()
    p.locator('.queue').get_by_text('Log conversation').first.click()
    hit('Caught up')
    hit('Save')
    assert '/10' in p.locator('.meter').inner_text()
    for w in [320,390,768,1280]:
        p.set_viewport_size({'width':w,'height':800})
        for tab in ['Outreach','Paths','Introductions']:
            section(tab)
            assert p.evaluate("['.hubNav','.workspace'].every(s=>document.querySelector(s).scrollWidth<=document.querySelector(s).clientWidth+1)"),(w,tab)
    print('Safe areas, matching, consent gates, path changes, outreach and layout passed')
