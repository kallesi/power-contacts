"""Exercise the visual editor and all three theme preferences."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    p = browser.new_page(color_scheme='light')
    p.set_default_timeout(4000)
    p.goto('http://localhost:4173/')
    def click(label):
        p.get_by_text(label,exact=True).filter(visible=True).last.click()
    click('Settings')
    click('Dark')
    p.reload()
    p.locator('.line').first.wait_for()
    def color():
        return p.evaluate('getComputedStyle(document.documentElement).backgroundColor')
    dark=color()
    click('Settings')
    click('Light')
    assert color()!=dark
    click('System')
    p.emulate_media(color_scheme='dark')
    assert color()==dark
    p.get_by_title('Close',exact=True).click()
    click('Calendar')
    click('Network')
    click('All contacts')
    click('Relationship')
    click('Edit relationship')
    for w,h in [(320,568),(390,844),(1280,720)]:
        p.set_viewport_size({'width':w,'height':h})
        for tab in ['Person','Connection','Follow-up']:
            click(tab)
            rect=p.locator('.saveRow button').bounding_box()
            assert rect['y']+rect['height']<=h
            assert p.evaluate("document.querySelector('.questions').scrollWidth<=document.querySelector('.questions').clientWidth")
    click('How was the trip?')
    click('Person')
    click('Warm')
    click('Save relationship')
    p.get_by_text('Warm',exact=True).wait_for()
    p.get_by_text('Reflective in groups.',exact=False).wait_for()
    click('Overview')
    p.get_by_text('How was the trip?',exact=False).wait_for()
    click('Remind')
    click('Plan coffee')
    click('Tomorrow')
    click('Save')
    p.get_by_text('Plan coffee',exact=False).wait_for()
    print('Dark, light, system, prompt choices, note preservation and quick reminders passed')
