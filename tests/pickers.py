"""Run against the production build on localhost:4173."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto('http://localhost:4173/')
    def tap(text):
        p.get_by_text(text,exact=True).filter(visible=True).last.tap()
    def field(name):
        return p.get_by_role('combobox',name=name,exact=True)
    tap('Amelia Chen')
    tap('Relationship')
    tap('Edit relationship')
    tap('Connection')
    role=field('Who is this person to me?')
    role.tap()
    role.fill('cou')
    p.get_by_role('option',name='Cousin',exact=True).tap()
    assert role.input_value()=='Cousin'
    for name in ['Family','Mother’s side','Extended family']:
        p.locator('.circleChoices').get_by_text(name,exact=True).tap()
    p.get_by_label('New circle',exact=True).fill('Summer cousins')
    intro=field('Introduced by')
    intro.fill('garcia')
    assert p.get_by_role('option').count()==1
    intro.press('Enter')
    assert intro.input_value()=='Elena García'
    for width in [320,390,1280]:
        p.set_viewport_size(dict(width=width,height=800))
        assert p.locator('.questions').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.set_viewport_size(dict(width=390,height=844))
    tap('Save relationship')
    for s in ['Summer cousins','Mother’s side','Extended family','Cousin']:
        p.locator('.chips').get_by_text(s,exact=True).wait_for()
    tap('Edit relationship')
    tap('Connection')
    assert intro.input_value()=='Elena García'
    role.fill('Second cousin once removed')
    role.press('Enter')
    tap('Save relationship')
    p.locator('.chips').get_by_text('Second cousin once removed').wait_for()
    tap('Network')
    field('Find a connection').tap()
    field('Find a connection').fill('zzzz')
    p.get_by_text('No matches',exact=True).wait_for()
    field('Find a connection').press('Escape')
    assert p.locator('.cardPaths').is_visible()
    assert not p.locator('select').count()
    assert not errors,errors
    print('Family roles, family circles, custom labels and searchable people passed')
