"""Touch navigation in Chromium against the built app on port 4173."""
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    p = browser.new_page(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    p.set_default_timeout(5000)
    installed = '--ios-pwa' in sys.argv
    if installed:
        p.add_init_script("""Object.defineProperty(navigator,'standalone',{value:true});
            window.claimed = [];
            for (const type of ['touchstart','touchmove'])
                document.addEventListener(type, e => {
                    if(e.defaultPrevented) window.claimed.push(type);
                }, {passive:true});
        """)
    p.goto('http://localhost:4173/')
    original_length = p.evaluate('history.length')
    session = p.context.new_cdp_session(p)

    def swipe(x=300, y=380, dx=-185, dy=0):
        for i in range(9):
            session.send('Input.dispatchTouchEvent', {
                'type': 'touchStart' if not i else 'touchMove',
                'touchPoints': [dict(x=x+dx*i/8, y=y+dy*i/8)]
            })
        session.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
        p.wait_for_timeout(500)

    def drag(locator):
        box = locator.bounding_box()
        swipe(box['x'] + box['width']*.85, box['y'] + box['height']*.5, -box['width']*.55)

    p.get_by_text('Amelia Chen', exact=True).first.tap()
    card = p.locator('.cover')
    card.wait_for()
    # Inspect the transition before releasing, including a reversal.
    p.wait_for_timeout(300)
    for x in [300,250,165,270]:
        session.send('Input.dispatchTouchEvent', {
            'type':'touchStart' if x==300 else 'touchMove',
            'touchPoints':[dict(x=x,y=380)]
        })
        if x!=300:
            p.wait_for_function("dx => Math.abs(document.querySelector('main').getBoundingClientRect().x-dx)<2",arg=x-300)
            assert p.locator('.directory').is_visible()
    session.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    p.wait_for_timeout(350)
    assert card.is_visible() and p.locator('main').bounding_box()['x']==0
    assert not p.locator('.directory').is_visible()
    swipe(dx=-90,dy=-170)
    assert card.is_visible()
    swipe()
    if installed:
        assert p.evaluate('window.claimed.includes("touchmove")')
    p.locator('.bar').wait_for()
    p.locator('.bar').get_by_text('Settings').tap()
    p.locator('form.preferences').wait_for()
    swipe()
    p.locator('.bar').get_by_text('Network').tap()
    p.locator('.hubNav').get_by_text('Graph').tap()
    graph = p.locator('.networkCanvas')
    graph.wait_for()
    drag(p.locator('.hubNav'))
    assert graph.is_visible()
    p.get_by_title('Zoom in').tap()
    old = graph.get_attribute('viewBox')
    drag(graph)
    assert graph.is_visible() and graph.get_attribute('viewBox') != old
    p.get_by_title('Fit graph').click()
    node = p.get_by_role('button',name='Explore Amelia Chen')
    node.tap()
    card.wait_for()
    swipe()
    graph.wait_for()
    node.tap()
    card.wait_for()
    if installed:
        assert p.evaluate('history.length') == original_length
        p.wait_for_timeout(300)
        p.evaluate('window.claimed = []')
        swipe(x=386,y=170)
        assert p.evaluate('window.claimed.includes("touchstart")')
    else:
        p.go_back()
    graph.wait_for()
    swipe(y=500)
    graph.wait_for(state='hidden')
    p.locator('.hubNav').wait_for()
    if installed:
        swipe(x=4,dx=180)
        assert p.evaluate('history.length') == original_length
        assert p.evaluate('history.state?.pcBack') is None
    else:
        p.go_back()
    p.locator('.directory header').wait_for()
    assert p.url == 'http://localhost:4173/'
    print('Swipe, scrolling, settings, graph pan and Back passed', 'simulated iOS standalone' if installed else 'browser')
