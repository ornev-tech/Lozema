"""Adds Haly to app/. Every edit must find its text exactly once, so a changed base stops the build instead of giving a half theme."""
import shutil, json, os, re, runpy
from urllib.parse import quote
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); A = os.path.join(ROOT, 'app'); LOGO = os.path.join(ROOT, '..', '..', '..', 'logo')
REVISION = 'P4'; BUILD = os.environ.get('LOZEMA_BUILD', 'local')   # shown in Settings and in the page's meta tag
S = runpy.run_path(os.path.join(HERE, 'haly.tokens.py')); P, SEM, COMP, SCRIM = S['PRIMITIVES'], S['SEMANTIC'], S['COMPONENT'], S['SCRIM']
read = lambda f: open(os.path.join(A, f), encoding='utf-8').read()
def write(f, s): open(os.path.join(A, f), 'w', encoding='utf-8').write(s)
def once(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:120]); return s.replace(a, b)

# ---- tokens.css: append, never edit
css = read('assets/tokens.css'); white = re.search(r'\[data-lz-theme=lozema-white\]\{\n(.*?)\n\}', css, re.S)[1]
rows = re.findall(r'--lozema-([a-z0-9-]+):([^;]+);', white); names = [n for n, _ in rows]
GEOMETRY = re.compile(r'^(nav-active-weight|nav-section-(size|case)|icon-(header|nav|nav-stroke)|check-size|notes-width|radius-.*|ring-width|shadow.*)$')
geometry = [(n, v) for n, v in rows if GEOMETRY.match(n)]; glow = [n for n in names if 'glow' in n]
missing = [n for n in names if n not in SEM and not GEOMETRY.match(n) and n not in glow]; extra = [n for n in SEM if n not in names]
assert not missing and not extra, (missing, extra); assert not [n for n in COMP if '--lozema-' + n + ':' in css], 'component token exists already'
line = lambda n, v: f'  --lozema-{n}:{v};'
out = '\n/* Haly, made by haly-theme/src/build.py from haly.tokens.py. Do not edit here. */\n:root{' + ' '.join(f'--lozema-{n}:{v[0]};' for n, v in P.items()) + '}\n'
out += '/* component tokens: outside Haly each one is the token its component used before */\n:root,[data-lz-theme]{\n' + '\n'.join(line(n, v[1]) for n, v in COMP.items()) + '\n}\n'
val = lambda p: p if p == 'transparent' else f'var(--lozema-{p})'
out += '[data-lz-theme=haly]{\n  color-scheme:light;\n' + '\n'.join(line(n, val(SEM[n][0])) for n in names if n in SEM) + '\n' + '\n'.join(line(n, v[0]) for n, v in COMP.items()) + '\n' + line('scrim', SCRIM[0]) + '\n' + line('page-glow', 'none') + '\n  /* sizes, corners and shadows: the values of Lozema White */\n' + '\n'.join(line(n, v) for n, v in geometry) + '\n}\n[data-lz-theme=haly]:lang(ar){--lozema-caption-size:.8125rem;}\n'
# Haly Red: Haly plus the values of haly-red.tokens.py
R = runpy.run_path(os.path.join(HERE, 'haly-red.tokens.py')); RP, RS, RC = R['PRIMITIVES'], R['SEMANTIC'], R['COMPONENT']; ALL = {**P, **RP}
assert not [t for t in RS if t not in SEM] and not [t for t in RC if t not in COMP] and not [p for p in [*RS.values(), *RC.values()] if p != 'transparent' and p not in ALL]
assert not [p for p in RP if p not in RS.values() and p not in RC.values() and '{' + p + '}' not in R['RULES']], 'unused primitive'
red = {n: RS.get(n, SEM[n][0]) for n in names if n in SEM}
out += '/* Haly Red, from haly-red.tokens.py */\n:root{' + ' '.join(f'--lozema-{n}:{v[0]};' for n, v in RP.items()) + '}\n'
out += '[data-lz-theme=haly-red]{\n  color-scheme:light;\n' + '\n'.join(line(n, val(v)) for n, v in red.items()) + '\n' + '\n'.join(line(n, val(RC[n]) if n in RC else v[0]) for n, v in COMP.items()) + '\n' + line('scrim', SCRIM[0]) + '\n' + line('page-glow', 'none') + '\n' + '\n'.join(line(n, v) for n, v in geometry) + '\n}\n[data-lz-theme=haly-red]:lang(ar){--lozema-caption-size:.8125rem;}\n'
write('assets/tokens.css', css + out)

# ---- app.css: eight places read a component token instead of the general one
s = read('assets/app.css')
btn = re.search(r'^\.btn\{display:inline-flex.*$', s, re.M)[0]
new = once(once(btn, 'border:1px solid var(--lozema-border-default)', 'border:1px solid var(--lozema-button-border)'), 'color:var(--lozema-text-primary)', 'color:var(--lozema-button-text)')
s = once(s, btn, new + '\n.btn:not(.main,.danger,.quiet,.bad,.search-btn,:disabled,[aria-disabled=true],[aria-pressed=true],.addon>*):hover{background:var(--lozema-button-hover-bg);color:var(--lozema-button-hover-text)}.btn.quiet,.addon>.btn{--lozema-button-text:var(--lozema-text-primary);--lozema-button-icon:var(--lozema-icon-button)}')
s = once(s, '.btn>.icon{color:var(--lozema-icon-button)}', '.btn>.icon{color:var(--lozema-button-icon)}')
s = once(s, '.input[aria-invalid=true]:focus-visible{box-shadow:0 0 0 var(--lozema-ring-width) var(--lozema-ring-field)}', '.input[aria-invalid=true]:focus-visible{box-shadow:0 0 0 var(--lozema-ring-width) var(--lozema-ring-field-invalid)}')
s = once(s, '.search-btn{justify-content:flex-start;color:var(--lozema-text-muted);', '.search-btn{justify-content:flex-start;background:var(--lozema-header-search-bg);color:var(--lozema-header-search-text);')
s = once(s, 'calc(100% - 440px));border-color:var(--lozema-border-default)}', 'calc(100% - 440px));border-color:var(--lozema-header-search-border)}.search-btn kbd{color:var(--lozema-header-search-key)}')
s = once(s, '.search-btn:hover{border-color:var(--lozema-text-muted)}', '.search-btn:hover{border-color:var(--lozema-header-search-edge-hover)}')
# the owner's logo: white on its own red box, the same in every theme. It is not a color token, so no theme changes its values.
def official(f, box):
    """The white shapes of one of the owner's files, cut to their edges. Nothing is redrawn: only the title and the red tile are left out."""
    t = open(os.path.join(LOGO, f), encoding='utf-8').read(); assert '#fff' in t
    t = re.sub(r'<title>.*?</title>|<rect[^>]*/>', '', t)
    t = re.sub(r'^<svg[^>]*>', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" fill="#fff">', t, count=1)
    return 'url("data:image/svg+xml,' + quote(re.sub(r'\s+', ' ', t).replace('> <', '><').strip().replace('"', "'"), safe=" =:/'(),") + '")'
RED = re.search(r'<rect[^>]*fill="(#[0-9A-Fa-f]{6})"', open(os.path.join(LOGO, 'Lozema-Icon.svg'), encoding='utf-8').read())[1].lower(); assert RED == '#e52405'
L = 'html[data-lz-theme] .brand'
s += f'''
/* Logo, made by haly-theme/src/build.py from the owner's files in logo/. Its red is the red of those files. Phones and tablets show the L alone. */
{L}{{--logo:{official('Lozema-Wordmark-White.svg', '31 14 1555 252')};--logo-mark:{official('Lozema-Icon.svg', '71 82 258 235')}}}
{L} span{{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
{L} i{{inline-size:129px;block-size:32px;border-radius:var(--lozema-radius-md);background:{RED};forced-color-adjust:none}}
html[data-lz-theme] .top .brand{{align-self:stretch;flex:none}}
html[data-lz-theme] .top .brand i{{inline-size:139px;block-size:100%;border-radius:0}}
html[data-lz-theme] .top .brand:focus-visible{{outline-color:#fff;outline-offset:-5px}}
{L} i::after{{position:absolute;inline-size:106.4px;block-size:17.3px;left:calc(50% - 53.2px);top:calc(50% - 8.35px);border:0;transform:none;background:#fff;-webkit-mask:var(--logo) center/contain no-repeat;mask:var(--logo) center/contain no-repeat}}
@media (max-width:1199px){{{L} i{{inline-size:32px}}html[data-lz-theme] .top .brand i{{inline-size:48px}}{L} i::after{{inline-size:21px;block-size:19.2px;left:calc(50% - 10.5px);top:calc(50% - 9.6px);-webkit-mask-image:var(--logo-mark);mask-image:var(--logo-mark)}}html[data-lz-theme] .top .brand i::after{{inline-size:22px;block-size:20px;left:calc(50% - 11px);top:calc(50% - 10px)}}}}
'''
s += '''/* back to the previous page: an arrow before the logo, against the reading direction */
/* the logo in motion, the owner's animation: two arrows become the L, then the name opens. Small screens show the first half, up to the L. It plays once and leaves the still logo */
.brand i{position:relative;overflow:hidden}.brand i::before{content:"";position:absolute;visibility:hidden;inline-size:139.5px;block-size:20.74px;left:calc(50% - 69.75px);top:calc(50% - 10.37px);background:url(logo-motion.png) 0 0/100% 6800% no-repeat}
@keyframes logo-still{from,to{visibility:hidden}}
@keyframes logo-frames{from{visibility:visible;background-position:0 0}11.69%{background-position:0 0;animation-timing-function:steps(68,jump-none)}to{visibility:visible;background-position:0 100%}}
@keyframes logo-frames-small{from{visibility:visible;background-position:0 13.433%}33%{background-position:0 13.433%;animation-timing-function:steps(20,jump-none)}to{visibility:visible;background-position:0 41.791%}}
@media (prefers-reduced-motion:no-preference){.brand i.play::before{animation:logo-frames 3.08s both}.brand i.play::after{animation:logo-still 3.08s}}
@media (max-width:1199px){.brand i::before{inline-size:158.3px;block-size:23.54px;left:calc(50% - 79.15px);top:calc(50% - 11.77px)}.brand i.play::before{animation-name:logo-frames-small;animation-duration:1.2s}.brand i.play::after{animation-duration:1.2s}}
/* a narrower side menu, 240px in Arabic and 264 in English instead of 322, and two arrows at the foot of the icon rail that close it and open it again */
@media (min-width:992px){body:not(.rail-only){--side:240px}:lang(en)>body:not(.rail-only){--side:264px}}
.side-nav:has(#side-b){grid-template-rows:minmax(0,1fr) auto}.side-nav:has(#side-b)>.nav{grid-area:1/2/3/3}.side-nav>.rail:has(#side-b){grid-area:2/1}#side-b{gap:0}#side-b .icon+.icon{margin-inline-start:-10px}
#back-b .icon{rotate:180deg}#back-b:disabled{opacity:.4;background:none!important}
@media (max-width:359px){.top{padding-inline:4px}.top .btn.icon-only:not(.pop *),.top .search-btn{inline-size:40px}}
'''
s += '/* Haly Red: the parts that no shared token reaches */' + re.sub(r'\{(hr?-[a-z0-9-]+)\}', r'var(--lozema-\1)', R['RULES']).replace('T:dir', '[data-lz-theme=haly-red]:dir').replace('T ', '[data-lz-theme=haly-red] ')
write('assets/app.css', s)
s = read('assets/states.css')
s = once(s, '.search-btn.fx-hover{border-color:var(--lozema-text-muted)}', '.search-btn.fx-hover{border-color:var(--lozema-header-search-edge-hover)}')
s = once(s, '.input[aria-invalid=true].fx-focus{box-shadow:0 0 0 var(--lozema-ring-width) var(--lozema-ring-field)}', '.input[aria-invalid=true].fx-focus{box-shadow:0 0 0 var(--lozema-ring-width) var(--lozema-ring-field-invalid)}')
s = once(s, '\n.btn.quiet.fx-hover{', '\n.btn.fx-hover:not(.main,.danger,.quiet,.search-btn,.bad){background:var(--lozema-button-hover-bg);color:var(--lozema-button-hover-text)}\n.btn.quiet.fx-hover{')
write('assets/states.css', s)

# ---- default theme, before the first paint and in the preferences. A saved choice always wins.
h = read('index.html')
h = once(h, '<html lang="ar" dir="rtl" data-lz-theme="lozema-white"', '<html lang="ar" dir="rtl" data-lz-theme="haly"')
h = once(h, "if (!/^(azure-|lozema-white$)/.test(p.theme || '')) p.theme = old[p.theme] || 'lozema-white';", "if (!/^(azure-|lozema-white$|haly$|haly-red$)/.test(p.theme || '')) p.theme = old[p.theme] || 'haly';")
h = once(h, '<title>Lozema product page pilot</title>', '<title>Lozema preview</title>\n<meta name="lozema-build" content="' + REVISION + ' ' + BUILD + '">')
h = re.sub(r'<meta name="claude:search" content="[^"]*">', '<meta name="claude:search" content="Interactive preview of an Arabic-first admin design system with sample data: dashboard, products, orders, users, audit log, settings, dialogs and component library, in Arabic and English and in six themes. The product page has a tabbed and a classic layout. A preview, not the production application.">', h)
h = once(h, "'#product-1'", "'#dashboard'"); h = once(h, "location.hash = 'product-1'", "location.hash = 'dashboard'"); write('index.html', h)
u = read('assets/ui.js')
u = once(u, "/* The product default does not change in this proposal. White only opens first here because it is what is being reviewed. */", "/* Decided by the owner on 2026-12-23: Haly Teal is the default. A saved choice always wins. */")
u = once(u, "PRODUCT_DEFAULT_THEME = 'azure-accessible', PLANNED_DEFAULT_THEME = 'lozema-white'", "PRODUCT_DEFAULT_THEME = 'haly', PLANNED_DEFAULT_THEME = 'haly'"); u = once(u, "lang: 'ar', theme: 'lozema-white'", "lang: 'ar', theme: 'haly'"); u += "\n/* radio buttons of one sample get names of their own. Here, because a component page can open before library.js has loaded */\nLZ.ownRadios = r => { const n = uid('own'); $$('input[type=radio]', r).forEach(i => i.name += n); };\n"; write('assets/ui.js', u)

# ---- theme list: settings, header menu, comparison page and library read it
a = read('assets/app.js')
a = once(a, "const THEMES = () => [['lozema-white',", "const THEMES = () => [['haly', T('هالي تيل', 'Haly Teal'), 'palette', T('ثيم تيل برأس داكن. الافتراضي.', 'Teal theme with a dark header. The default.')], ['haly-red', T('هالي ريد', 'Haly Red'), 'palette', T('نسخة من هالي تيل بألوان تطبيق أورنيف.', 'A copy of Haly Teal in the colors of the Ornev app.')], ['lozema-white',")
a = once(a, "T('لوزيما أزور الواضح، وهو افتراضي المنتج حتى توافق على الأبيض', 'Lozema Azure Accessible, the product default until you approve White')", "T('هالي تيل', 'Haly Teal')")
a = once(a, "T('مقترح للمراجعة. يصبح الافتراضي فقط بعد موافقتك.', 'Proposal under review. Becomes the default only after your approval.')", "T('أسطح بيضاء هادئة وزر رئيسي داكن.', 'Quiet white surfaces with a dark main button.')")
a = once(a, "بألوان أوضح للقراءة. الافتراضي الحالي.', 'The same look with colors that are easier to read. The current default.'", "بألوان أوضح للقراءة.', 'The same look with colors that are easier to read.'")
a = once(a, "v.innerHTML = head(T('الإعدادات', 'Settings'), '') +", "v.innerHTML = head(T('الإعدادات', 'Settings'), `<span class=\"muted small\" id=\"build\">${T('الإصدار', 'Version')} <bdi>${esc($('meta[name=lozema-build]').content)}</bdi></span>`) +")
# every theme carries the family name. Only the shown names change: the ids stay, so saved choices and the locked Azure values are untouched.
for old, new in [("T('لوزيما الأبيض', 'Lozema White')", "T('هالي وايت', 'Haly White')"), ("T('لوزيما أزور الكلاسيكي', 'Lozema Azure Classic')", "T('هالي بلو كلاسيك', 'Haly Blue Classic')"), ("T('لوزيما أزور الواضح', 'Lozema Azure Accessible')", "T('هالي بلو', 'Haly Blue')"), ("T('لوزيما أزور الداكن', 'Lozema Azure Dark')", "T('هالي بلو دارك', 'Haly Blue Dark')"), ("T('الأبيض: قبل وبعد', 'White: before and after')", "T('هالي وايت: قبل وبعد', 'Haly White: before and after')")]: a = once(a, old, new)
c = read('assets/catalog.js')
for old, new in [("T('الأبيض: قبل وبعد', 'White: before and after')", "T('هالي وايت: قبل وبعد', 'Haly White: before and after')"), ("T('ما تغير في الواضح ولماذا', 'What Accessible changes, and why')", "T('ما تغير في هالي بلو ولماذا', 'What Haly Blue changes, and why')"), ("T('تغييرات الواضح', 'Changes in Accessible')", "T('تغييرات هالي بلو', 'Changes in Haly Blue')"), ("T('ما تغير في الداكن ولماذا', 'What Dark changes, and why')", "T('ما تغير في هالي بلو دارك ولماذا', 'What Haly Blue Dark changes, and why')"), ("T('تغييرات الداكن', 'Changes in Dark')", "T('تغييرات هالي بلو دارك', 'Changes in Haly Blue Dark')"), ("يختار الواضح أو الداكن.", "يختار هالي بلو أو هالي بلو دارك."), ("should choose Accessible or Dark.", "should choose Haly Blue or Haly Blue Dark."), ("هل ما زال الواضح والداكن يشبهان أزور كما تريد؟", "هل ألوان هالي بلو وهالي بلو دارك كما تريد؟"), ("Do Accessible and Dark still look like Azure the way you want?", "Do Haly Blue and Haly Blue Dark look the way you want?"), ("T('السمات الثلاث', 'The three themes')", "T('سمات هالي بلو', 'The Haly Blue themes')"), ("'سمات أزور باقية كما هي، والافتراضي لم يتغير', 'Azure themes unchanged, default unchanged'", "'سمات هالي بلو باقية كما هي، والافتراضي لم يتغير', 'Haly Blue themes unchanged, default unchanged'"), ("T('الأبيض والمرجع', 'White and the reference')", "T('هالي وايت والمرجع', 'Haly White and the reference')")]: c = once(c, old, new)
for old, new, n in [("T('حدود الكلاسيكي', 'Limits of Classic')", "T('حدود هالي بلو كلاسيك', 'Limits of Haly Blue Classic')", 2), ("T('أزور الحالي', 'Azure now')", "T('هالي بلو الحالي', 'Haly Blue now')", 2), ("T('الأبيض المقترح', 'White, proposed')", "T('هالي وايت المقترح', 'Haly White, proposed')", 2)]:
    assert c.count(old) == n, (c.count(old), old); c = c.replace(old, new)
# the preview names only its own product
for old, new in [("مع كلمة Serenity داخل السطر.", "مع كلمة Lozema داخل السطر."), ("في Serenity يُنشأ هذا النموذج من تعريف C#.", "في التطبيق يُنشأ هذا النموذج من تعريف C#."), ("In Serenity this form is made from a C# definition.", "In the application this form is made from a C# definition."), ("T('السمات وقياسات الأحجام مقترحة وليست معتمدة.', 'Themes and sizes are proposals, not approved.')", "T('السمات الست معتمدة للتنفيذ. تثبيت التصميم النهائي لم يُعتمد بعد.', 'The six themes are approved for implementation. The final design freeze is not approved yet.')"), ("T('مقترح تصميم ببيانات تجريبية. غير معتمد، ولم يتغير الافتراضي.', 'Design proposal with sample data. Not approved, and the default has not changed.')", "T('مقارنة ببيانات تجريبية. هالي وايت معتمد للتنفيذ، والافتراضي هو هالي تيل.', 'A comparison with sample data. Haly White is approved for implementation; Haly Teal is the default.')")]: c = once(c, old, new)
write('assets/catalog.js', c)
# decided by the owner on 2026-12-23: record pages open in tabs, Classic stays one click away
d = read('assets/record-page.js'); d = once(d, "DEFAULT_LAYOUT = 'classic'", "DEFAULT_LAYOUT = 'tabbed'"); write('assets/record-page.js', d)
# the two arrows: hide the side menu, leave the icon rail, show it again. Below 1200px there is no room beside the page, so they open the menu over it, like the menu button.
a = once(a, "join('') : ''}</nav>${rail ? '' :", "join('') : ''}</nav>${drawer ? '' : `<div class=\"rail\"><button type=\"button\" class=\"btn quiet icon-only\" id=\"side-b\" aria-label=\"${rail ? T('إظهار القائمة الجانبية', 'Show the side menu') : T('إخفاء القائمة الجانبية', 'Hide the side menu')}\" data-tip=\"${rail ? T('إظهار القائمة الجانبية', 'Show the side menu') : T('إخفاء القائمة الجانبية', 'Hide the side menu')}\">${icon(rail ? 'next' : 'back').repeat(2)}</button></div>`}${rail ? '' :")
a = once(a, "const b = e.target.closest('#nav-b'); if (!b) return;", "const b = e.target.closest('#nav-b,#side-b'); if (!b) return;")
a = once(a, "LZ.save(); paintNav(); LZ.headShift(); }", "LZ.save(); paintNav(); LZ.headShift(); if (b.id === 'side-b') $('#side-b')?.focus(); }")
# the logo moves once when the app opens, after signing in, and whenever the pointer comes to it. Never in a loop: WCAG 2.2.2 asks for a pause button then. Not at all for people who asked for less motion.
shutil.copyfile(os.path.join(HERE, 'logo-motion.png'), os.path.join(A, 'assets/logo-motion.png'))
a = once(a, "const shell = () => {\n", '''const film = new Image(); film.src = 'assets/logo-motion.png'; let opened = '';
const playLogo = i => { if (i && !matchMedia('(prefers-reduced-motion:reduce)').matches) film.decode().then(() => i.classList.add('play')).catch(() => {}); };
const openLogo = () => { const k = route.name === 'sign-in' ? 'sign-in' : 'app'; if (k !== opened) { opened = k; playLogo($('.brand i')); } };
document.addEventListener('animationend', e => { if (/^logo-frames/.test(e.animationName)) e.target.classList.remove('play'); });
document.addEventListener('mouseover', e => { const b = e.target.closest?.('.brand'); if (b && !b.contains(e.relatedTarget)) playLogo($('i', b)); });
const shell = () => {
''')
a = once(a, "takeFilters(); p(view(), route.arg); LZ.enhance(view()); }", "takeFilters(); p(view(), route.arg); LZ.enhance(view()); } openLogo();")
# back button in the header. The trail holds only pages of this visit, so it never leaves the app; without one it goes to the dashboard. The unsaved changes question still comes first.
a = once(a, '''<a class="brand" href="#dashboard" aria-label="Lozema">''', '''${ibtn('arrow', T('الرجوع إلى الصفحة السابقة', 'Back to the previous page'), { id: 'back-b', a: 'data-act="back"' })}<a class="brand" href="#dashboard" aria-label="Lozema">''')
a = once(a, "const shell = () => {\n", "let trail = null;\nconst paintBack = () => { trail ??= [lastHash]; const b = $('#back-b'); if (b) b.disabled = trail.length < 2 && route.name === 'dashboard'; };\nconst moved = (from, to) => { trail ??= [from]; trail[trail.length - 1] = from; if (from === 'sign-in' || to === 'sign-in') trail = [to]; else if (trail.at(-2) === to) trail.pop(); else if (from !== to) trail.push(to); };\nconst shell = () => {\n")
a = once(a, "$('#user-b').innerHTML = avatar(ME.name);", "paintBack(); $('#user-b').innerHTML = avatar(ME.name);")
a = once(a, "route = next; lastHash = next.hash; $('dialog.drawer')?.shut?.('x'); render(true);", "moved(lastHash, next.hash); route = next; lastHash = next.hash; $('dialog.drawer')?.shut?.('x'); render(true); paintBack();")
a = once(a, "  palette: () => palette(),", "  back: () => { if (trail.length > 1) history.back(); else go('dashboard'); },\n  palette: () => palette(),")
write('assets/app.js', a)
l = read('assets/library.js'); l = once(l, "LZ.ownRadios = r => { const n = uid('own'); $$('input[type=radio]', r).forEach(i => i.name += n); };", ''); l = once(l, "'FND-01': [{ t: 'lozema-white' },", "'FND-01': [{ t: 'haly' }, { t: 'haly-red' }, { t: 'lozema-white' },"); write('assets/library.js', l)

# ---- the same tokens as data
ref = lambda p: {'value': 'transparent'} if p == 'transparent' else {'primitive': p, 'value': P[p][0]}
var = lambda v: ref(v[len('var(--lozema-'):-1])
json.dump({'theme': 'haly', 'name': 'Haly Teal', 'primitives': {n: {'value': v, 'kind': k, 'role': r} for n, (v, k, r) in P.items()}, 'semantic': {n: {**ref(p), 'role': r} for n, (p, r) in SEM.items()}, 'component': {n: {**var(v), 'otherThemes': o, 'role': r} for n, (v, o, r) in COMP.items()}, 'scrim': {'value': SCRIM[0], 'role': SCRIM[1]}, 'sharedWithWhite': dict(geometry)}, open(os.path.join(ROOT, 'haly.tokens.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump({'theme': 'haly-red', 'name': 'Haly Red', 'copyOf': 'haly', 'primitives': {n: {'value': v, 'kind': k, 'role': r} for n, (v, k, r) in RP.items()}, 'semantic': {n: {'primitive': p, 'value': 'transparent' if p == 'transparent' else ALL[p][0], 'role': SEM[n][1], 'kept': n not in RS} for n, p in red.items()}, 'component': {n: {'primitive': RC[n], 'value': 'transparent' if RC[n] == 'transparent' else ALL[RC[n]][0], 'role': COMP[n][2]} for n in COMP}, 'rules': R['RULES'].strip().split('\n')}, open(os.path.join(ROOT, 'haly-red.tokens.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'Haly Red: {len(RP)} primitives, {len(RS)} semantic and {len(RC)} component tokens of its own, {len(red) - len(RS)} kept from Haly')
print(f'built app/: {len(P)} primitives, {len(SEM)} semantic and {len(COMP)} component tokens, {len(geometry)} sizes shared with White')
