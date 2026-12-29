"""Test URLs without navigating to WhatsApp or LinkedIn."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    p.goto('http://localhost:4173/')
    p.set_default_timeout(4000)
    def hit(label):
        p.get_by_text(label,exact=True).filter(visible=True).last.click()
    hit('Amelia Chen')
    for label,value in [('Email','test@example.org'),('Location','Helsinki')]:
        p.get_by_title('Edit '+label).click()
        p.fill('input[aria-label='+label+']',value)
        if label=='Email':
            p.locator('.summary p').tap()
        else:
            p.get_by_title('Save '+label).click()
        p.get_by_title('Edit '+label).get_by_text(value).wait_for()
    assert p.locator('.whatsapp').get_attribute('href')=='https://wa.me/14155550128'
    p.get_by_title('Edit Phone').click()
    p.fill('input[aria-label=Phone]', '+358401234567')
    p.get_by_title('Cancel Phone').tap()
    assert p.locator('.whatsapp').get_attribute('href')=='https://wa.me/14155550128'
    assert not p.locator('.actions a[href^="sms:"]').count()
    p.get_by_title('Edit Phone').click()
    p.fill('input[aria-label=Phone]', '5550128')
    p.get_by_title('Save Phone').click()
    p.locator('.actions a[href="tel:5550128"]').wait_for()
    assert not p.locator('.actions .whatsapp, .actions a[href^="sms:"]').count()
    p.get_by_title('Edit Phone').click()
    p.fill('input[aria-label=Phone]', '+14155550128')
    p.get_by_title('Save Phone').click()
    p.locator('.whatsapp').wait_for()
    assert not p.locator('.linkedin').count()
    hit('Add note')
    p.fill('textarea','Profile: linkedin.com/in/example-test/')
    hit('Save')
    assert p.locator('.linkedin').get_attribute('href')=='https://www.linkedin.com/in/example-test'
    p.locator('.nameButton').click()
    p.fill('.nameEditor input','Discard')
    p.keyboard.press('Escape')
    p.locator('.nameButton').click()
    assert p.input_value('.nameEditor input')=='Amelia Chen'
    p.fill('.nameEditor input','First Edit')
    p.locator('.summary p').click()
    p.locator('.nameButton').get_by_text('First Edit').click()
    p.fill('.nameEditor input','Alex Doe')
    p.keyboard.press('Enter')
    p.locator('.nameButton').get_by_text('Alex Doe').wait_for()
    p.locator('.cover').get_by_text('Edit',exact=True).click()
    assert not p.locator('input[name=name]').count()
    p.fill('input[name=LinkedIn]','https://uk.linkedin.com/in/override/')
    hit('Save contact')
    assert p.locator('.linkedin').get_attribute('href')=='https://www.linkedin.com/in/override'
    for width in [320,390,800,1024,1440]:
        p.set_viewport_size({'width':width,'height':820})
        assert p.evaluate("Array.from(document.querySelectorAll('.actions,.actions>*')).every(el=>el.clientWidth>=el.scrollWidth-1)"),width
    print('Inline editing, note discovery, explicit override and action widths passed')
