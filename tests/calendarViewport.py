import sys;errors=0
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 for e in [pw.chromium,pw.webkit]:
  b=e.launch()
  for w,h in [(320,568),(360,640),(390,664),(390,740),(390,844),(412,783)]:
   p=b.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce',color_scheme='light');p.goto(sys.argv[1]);p.wait_for_selector('[data-day]');p.evaluate('document.fonts.ready');p.add_style_tag(content='*{animation:none!important;transition:none!important;scroll-behavior:auto!important}')
   days=p.evaluate('Array.from(document.querySelectorAll("[data-day]:enabled")).filter(c=>c.getBoundingClientRect().bottom<=innerHeight).map(c=>c.dataset.day)');bad=[];gone=[]
   initial=p.locator('.cal-title').bounding_box()['y'];close=p.locator('[data-close-grid]').bounding_box()['y'];assert days
   for d in days:
    p.evaluate('scrollTo(0,0)');p.locator('[data-day="'+d+'"]').tap(timeout=2500);r=p.locator('.cal-title').bounding_box();y=r['y'];
    cell=p.locator('.cal-cell[aria-pressed=true]').bounding_box();sheet=p.locator('.cal-panel').bounding_box();bar=p.locator('.cal-bar').bounding_box()
    cut=p.locator('.cal-grid').evaluate('e=>e.scrollTop%e.querySelector(`[data-week]`).offsetHeight')
    if cut or y!=initial or y<0 or p.locator('[data-close-grid]').bounding_box()['y']!=close:bad.append((d,y))
    if cell['y']+cell['height']>sheet['y']+.5 or cell['y']<bar['y']+bar['height']-.5 or sheet['height']>h*.58+1:gone.append(d)
    if (h,d) in [(664,'2027-01-23'),(740,'2027-01-30')]:p.screenshot(path=e.name+str(h)+'.png')
    p.locator('[data-dismiss]').tap(timeout=2500)
   print(e.name,w,h,len(days),len(bad),len(gone),bad,flush=True);p.close()
   errors+=len(bad)+len(gone)
  b.close()
assert not errors
