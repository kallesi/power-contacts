"""Simulate status bar heights in the installed phone layout."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(viewport={'width':402,'height':874},is_mobile=True,has_touch=True,color_scheme='dark')
    p.set_default_timeout(4000)
    p.goto('http://localhost:4173/')
    def hit(label):
        p.get_by_text(label,exact=True).filter(visible=True).last.click()
    p.locator('.directory header').wait_for()
    def check(inset):
        p.evaluate('(n)=>document.documentElement.style.setProperty("--safe-top",n+"px")',inset)
        assert not p.locator('.top').is_visible()
        assert p.locator('.directory header').bounding_box()['y']==inset
        assert p.locator('.bar').is_visible()
        assert p.evaluate("document.querySelector('.directory').scrollWidth<=innerWidth")
    for w,h,inset in [(320,568,0),(874,402,0),(390,844,47),(402,874,62)]:
        p.set_viewport_size({'width':w,'height':h})
        check(inset)
    hit('Get started')
    for field in p.locator('input[type=password]').all():
        field.fill('test status bar only')
    hit('Start on this device')
    hit('Add a contact')
    p.fill('input[name=name]','Header test')
    hit('Save contact')
    p.locator('.opened main').wait_for()
    p.go_back()
    check(62)
    for label in ['Calendar','Network']:
        hit(label)
        assert not p.locator('.top').is_visible()
        assert p.locator('.directory').bounding_box()['y']==62
    hit('Settings')
    p.get_by_text('Saved on this device.',exact=False).wait_for()
    print('Phone header and safe area checks passed')
