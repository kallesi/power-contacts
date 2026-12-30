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
    hit('Network')
    assert p.locator('.knownPeople .personLink').count()==4
    # The hover background must leave space around both the avatar and the name.
    assert p.locator('.knownPeople .personLink').evaluate_all('''buttons =>
        buttons.every(button => {
            const row = button.getBoundingClientRect()
            const avatar = button.querySelector('span').getBoundingClientRect()
            const name = button.querySelector('b').getBoundingClientRect()
            return avatar.left >= row.left + 6 && name.right <= row.right - 6
        })''')
    contact('Find a connection','daniel')
    p.get_by_text('Connected through',exact=False).wait_for()
    hit('Record link')
    p.get_by_text('Connected',exact=True).wait_for()
    assert p.locator('.knownPeople .personLink').count()==5
    hit('Remove link')
    hit('Confirm removal')
    assert p.locator('.knownPeople .personLink').count()==4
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
    assert not card.get_by_text('Plan a follow-up').count()
    section('Graph')
    assert p.locator('.networkEdge').count()>0
    assert not p.locator('.networkCanvas line[stroke-dasharray]').count()
    assert p.locator('.pairStrip button').count()
    assert p.locator('.graphNode').evaluate_all('''nodes => {
        const labels = nodes.map(node => node.getAttribute("aria-label"));
        const shared = nodes.find(node => node.getAttribute("aria-label")==="Explore Amelia Chen")
        const tile = shared.querySelector("rect").getBoundingClientRect()
        return new Set(labels).size === labels.length &&
            [...document.querySelectorAll(".groupBox circle")].filter(circle => {
                const b = circle.getBoundingClientRect()
                return Math.hypot(tile.x+tile.width/2-b.x-b.width/2,
                    tile.y+tile.height/2-b.y-b.height/2) < b.width/2
            }).length === 2
    }''')
    p.locator('.pairStrip button').first.tap()
    assert p.locator('.mapRoster button').count()==2
    p.locator('.pairStrip button').first.tap()
    name = p.get_by_role('button',name='Explore Amelia Chen').locator('text')
    assert name.text_content()=="AC"
    p.get_by_title('Zoom in').tap()
    assert name.text_content()=='Amelia C.'
    p.get_by_title('Fit graph').tap()
    assert name.text_content()=='AC'
    p.locator('.overlaps button').first.tap()
    assert p.locator('.groupBox circle').count()==2
    assert p.locator('.graphNode').evaluate_all("""nodes => {
        const circles = [...document.querySelectorAll('.groupBox circle')];
        return nodes.every(node => {
            const box = node.querySelector('rect').getBoundingClientRect();
            const inside = circles.filter(c => {
                const b = c.getBoundingClientRect();
                const dx = Math.max(Math.abs(box.left-b.x-b.width/2),Math.abs(box.right-b.x-b.width/2));
                const dy = Math.max(Math.abs(box.top-b.y-b.height/2),Math.abs(box.bottom-b.y-b.height/2));
                return Math.hypot(dx,dy) <= b.width/2;
            });
            return inside.length === (/Amelia Chen|Clara Rossi/.test(node.getAttribute('aria-label')) ? 2 : 1);
        });
    }""")
    assert p.locator('.mapRoster button').count()==2
    p.get_by_title('Zoom in').tap()
    assert p.locator('.networkCanvas').get_attribute('data-zoom')=='true'
    p.get_by_title('Fit graph').tap()
    p.get_by_role('button',name='Explore Amelia Chen').tap()
    assert p.locator('.nameButton').inner_text()=='Amelia Chen'
    p.get_by_title('Back',exact=True).tap()
    p.locator('.networkCanvas').wait_for()
    assert p.locator('.mapRoster button').count()==2
    p.get_by_role('button',name='Explore Amelia Chen').tap()
    p.locator('main .tabs').get_by_text('Network',exact=True).tap()
    p.locator('.knownPeople .pathCircles button').first.tap()
    p.locator('.circleRoster').wait_for()
    section('Outreach')
    p.get_by_role('combobox',name="Weekly goal").click()
    p.get_by_role('option',name='10',exact=True).click()
    p.locator('.queue').get_by_text('Log conversation').first.click()
    hit('Caught up')
    hit('Save')
    assert '/10' in p.locator('.meter').inner_text()
    for w in [320,390,768,1280]:
        p.set_viewport_size({'width':w,'height':800})
        for tab in ['Outreach','Graph','Circles','Introductions']:
            section(tab)
            assert p.evaluate("['.hubNav','.workspace'].every(s=>document.querySelector(s).scrollWidth<=document.querySelector(s).clientWidth+1)"),(w,tab)
    print('Safe areas, matching, consent gates, path changes, outreach and layout passed')
