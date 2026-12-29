"""Check CRM filters, sorting and responsive layouts."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    p = browser.new_page()
    p.set_default_timeout(4000)
    p.goto('http://localhost:4173/')
    p.locator('.line').first.wait_for()
    for width in [320,375,430,741,820,992,1024,1280,1440]:
        p.set_viewport_size({'width':width,'height':750})
        assert p.evaluate("['.directory','.scroll','.top','.app','main'].every(s=>{const el=document.querySelector(s);return el.scrollWidth<=el.clientWidth+1})"),width
    p.locator('.thead .col-name').click()
    assert p.locator('.who b').first.inner_text()=='Sofia Lane'
    p.get_by_title('Hide details').click()
    assert not p.locator('main').is_visible()
    p.locator('.person').first.click()
    assert p.locator('main').is_visible()
    for width in [1440,390]:
        p.set_viewport_size({'width':width,'height':750})
        p.get_by_title('Filters').click()
        p.get_by_role('combobox',name='city').fill('Lon')
        p.get_by_role('option',name='London').click()
        p.get_by_text('Apply filters').click()
        assert p.locator('.line').count()==3
        p.get_by_title('Filters').click()
        p.get_by_text('Reset filters').click()
        assert p.locator('.line').count()==15
    print('Layout, filters and sorting passed')
