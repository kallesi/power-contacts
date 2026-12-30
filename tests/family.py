"""Family subgroups roll up once without creating artificial overlaps."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    p = browser.new_page(viewport=dict(width=390, height=844), has_touch=True,
                         is_mobile=True, color_scheme="dark", reduced_motion="reduce")
    p.set_default_timeout(6000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto('http://localhost:4173/')
    def tap(selector, text):
        p.locator(selector).get_by_text(text, exact=True).tap()
    for person in ['Finn Martin', 'Andrew Baker']:
        tap('.scroll',person)
        p.locator('.addCircle').tap()
        if person=='Andrew Baker':
            tap('.circleChoices','Family')
            tap('.circleChoices','Mother’s side')
        for label in ['Immediate family','Extended family','Mother’s side',
                      'Father’s side','Chosen family','In-laws']:
            assert p.locator('.circleChoices').get_by_text(label,exact=True).is_visible()
        tap('.circleChoices','In-laws')
        tap('form','Save circles')
        p.get_by_title('Back',exact=True).tap()
    tap('.bar','Network')
    tap('.hubNav','Graph')
    assert not p.locator('.graphFilters button',has_text='In-laws').count()
    family=p.locator('.graphFilters button',has_text='Family')
    assert family.locator('small').inner_text()=='3'
    assert not p.locator('.overlaps button',has_text='In-laws').count()
    assert p.locator('.overlaps button',has_text='Family').filter(has_text='Work').count()==1
    p.locator('.familyStrip button',has_text='In-laws').tap()
    assert p.locator('.mapRoster button').count()==2
    assert p.locator('.graphNode').count()==2
    outer=p.locator('.groupBox[aria-label="Filter Family"] circle').bounding_box()
    inner=p.locator('.groupBox[aria-label="Filter In-laws"] circle').bounding_box()
    assert outer['x']<inner['x'] and outer['width']>inner['width']
    for w in [320,390,1360]:
        p.set_viewport_size(dict(width=w,height=844))
        assert p.locator('.workspace').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.set_viewport_size(dict(width=390,height=844))
    tap('.hubNav','Circles')
    tap('.circleChart','Family')
    assert p.locator('.memberRow').count()==3
    assert p.locator('.branchRow').count()==2
    p.locator('.familyOptions summary').tap()
    tap('.familyOptions','In-laws')
    assert p.locator('.memberRow').count()==2
    p.get_by_text("New circle",exact=True).tap()
    p.get_by_label("Circle name").fill("Cousins")
    p.get_by_label("Subgroup of Family").check()
    p.get_by_text("Save circle",exact=True).tap()
    p.locator('.branchRow',has_text="Cousins").wait_for()
    assert not errors,errors
    print('Family rollups, subgroup filters and genuine overlaps passed')
