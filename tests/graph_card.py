"""Desktop graph, preview, card editing and compact circle meter layout."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(viewport={'width':1360,'height':860},color_scheme='dark')
    p.set_default_timeout(7000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto('http://localhost:4173/')
    def node(name):
        return p.get_by_role('button',name='Explore '+name,exact=True)
    p.get_by_title("New contact").click()
    p.fill("input[name=name]", "Unassigned Test")
    p.get_by_text("Save contact", exact=True).click()
    p.locator("nav").get_by_text("Network").click()
    p.locator(".hubNav").get_by_text("Graph").click()
    p.locator(".networkCanvas").wait_for()
    assert node("Unassigned Test").count()==0
    search=p.get_by_role("combobox",name="Find a person")
    search.fill("Unassigned Test")
    p.get_by_role("option").first.click()
    node("Unassigned Test").wait_for()
    p.get_by_title("Back to circles").click()
    amelia=node('Amelia Chen')
    assert p.locator('.groupBox circle').count()==4
    assert not p.locator('.graphNode circle').count()
    assert amelia.locator('text').text_content()=='Amelia C.'
    def check_labels():
        assert p.locator('.graphNode').evaluate_all('''nodes => nodes.length && nodes.every(node => {
            const text = node.querySelector('text');
            const tile = node.querySelector('rect').getBoundingClientRect();
            const strip = node.querySelector('rect + rect')?.getBoundingClientRect();
            const left = strip?.right ?? tile.left;
            const box = text.getBoundingClientRect();
            return !text.hasAttribute('textLength') && !text.hasAttribute('lengthAdjust')
                && box.left >= left && box.right <= tile.right
                && Math.abs(box.left + box.right - left - tile.right) < 2;
        })''')
    check_labels()
    p.get_by_title('Zoom in').click()
    check_labels()
    p.get_by_title('Fit graph').click()
    amelia.hover()
    tip=p.get_by_role('tooltip')
    assert 'Amelia Chen' in tip.inner_text() and 'Linear' in tip.inner_text()
    assert p.locator('main .nameButton').inner_text()=='Unassigned Test'
    amelia.click()
    tip.wait_for(state='hidden')
    assert p.locator('main .nameButton').inner_text()=='Amelia Chen'
    assert p.locator('.networkCanvas').is_visible()
    for w in [1360,1024,768]:
        p.set_viewport_size(dict(width=w,height=810))
        assert p.evaluate("['.hubNav','.workspace','main','.cover'].every(sel=>{const el=document.querySelector(sel);return el.scrollWidth<=el.clientWidth+1})"),w
        assert p.locator('main').bounding_box()['x']>p.locator('.networkCanvas').bounding_box()['x']
    p.set_viewport_size(dict(width=1360,height=860))
    p.get_by_text('Add note',exact=True).click()
    assert not p.locator('input[name=person]').count()
    p.fill('textarea','Graph card note')
    p.get_by_text('Save',exact=True).click()
    p.get_by_text('Graph card note').wait_for()
    node("Elena García").click()
    assert p.locator('.nameButton').inner_text()=='Elena García'
    assert not p.get_by_text('Graph card note').count()
    p.get_by_title('Hide details').click()
    assert not p.locator('main').is_visible()
    assert 'Elena García' in p.locator('.cardRail').inner_text()
    p.get_by_title('Show details').click()
    assert p.locator('.nameButton').inner_text()=='Elena García'
    p.get_by_title('Hide details').click()
    amelia.focus()
    p.keyboard.press("Shift+Tab")
    p.keyboard.press("Tab")
    tip.wait_for()
    amelia.press('Enter')
    p.get_by_text('Graph card note').wait_for()
    p.locator('main .tabs').get_by_text('Notes').click()
    for page in ['Calendar','Warmth','All contacts','Network']:
        p.locator('nav').get_by_text(page).click()
        assert p.locator('main .nameButton').inner_text()=='Amelia Chen'
        assert p.locator('main .tabs .active').inner_text()=='Notes'
    p.locator('.hubNav').get_by_text('Circles').click()
    assert p.locator('main').is_visible()
    p.locator('.circleChart button',has_text='Work').click()
    for w in [1360,768,390,320]:
        p.set_viewport_size(dict(width=w,height=810))
        assert p.locator('.memberRow').first.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),w
        assert p.locator('.circleMember .warmth').first.evaluate('e=>e.offsetHeight<22 && e.scrollWidth<=e.clientWidth+1 && getComputedStyle(e).backgroundColor==="rgba(0, 0, 0, 0)"'),w
    assert not errors,errors
    print('Graph hover, keyboard, full card, notes, switching and circle meters passed')
