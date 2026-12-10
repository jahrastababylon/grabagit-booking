"""Builds the deployable site (web/) and the single-file demo (dist/demo.html) from src/."""
import base64, io, os, shutil
from PIL import Image
ROOT = '/home/claude/grabagit-booking'
LOGO_B64 = open(f'{ROOT}/assets/logo.b64').read()
css = open(f'{ROOT}/src/style.css').read().replace('__LOGO__', LOGO_B64)
js = open(f'{ROOT}/src/app.js').read()

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&family=Unbounded:wght@500;600;700;800&display=swap" rel="stylesheet">'
SEARCH = 'Aplikacja szkoły muzycznej GRAB A GIT do rezerwacji lekcji: rodzic zakłada konto, dodaje dzieci, zapisuje je na lekcje indywidualne i do grup, przekłada i odwołuje zajęcia, płaci za lekcję lub miesiąc z góry. Głęboka leśna zieleń, logo ręki trzymającej gitarę, karty, kalendarz miesiąca z kropkami.'

def page(mode, title, body_scripts, inline_css=None):
    style = f'<style>\n{inline_css}\n</style>' if inline_css else '<link rel="stylesheet" href="style.css">'
    return f'''<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="claude:search" content="{SEARCH}">
<meta name="theme-color" content="#1d281a">
<link rel="icon" href="{'favicon.png' if not inline_css else ''}">
{FONTS}
{style}
</head>
<body>
<div id="root"></div>
<div id="ov" class="ov" hidden><div id="sh" class="sh" role="dialog" aria-modal="true"></div></div>
<div id="toast" role="status" aria-live="polite"></div>
{body_scripts}
</body>
</html>
'''

# ---- deployable site ----
W = f'{ROOT}/docs'
shutil.rmtree(W, ignore_errors=True); os.makedirs(f'{W}/vendor')
open(f'{W}/style.css', 'w').write(css)
open(f'{W}/app.js', 'w').write(js)
shutil.copy('/home/claude/node_modules/@supabase/supabase-js/dist/umd/supabase.js', f'{W}/vendor/supabase.js')
if not os.path.exists(f'{W}/config.js'):
    open(f'{W}/config.js', 'w').write(open(f'{ROOT}/src/config.js').read())
scripts = lambda mode: f'<script>window.GAG_MODE="{mode}"</script>\n<script src="config.js"></script>\n<script src="vendor/supabase.js"></script>\n<script src="app.js"></script>'
open(f'{W}/index.html', 'w').write(page('parent', 'GRAB A GIT · Kalendarz lekcji', scripts('parent')))
open(f'{W}/admin.html', 'w').write(page('admin', 'GRAB A GIT · Panel studia', scripts('admin')))
open(f'{W}/404.html', 'w').write('<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./"><title>GRAB A GIT</title>')
open(f'{W}/.nojekyll', 'w').write('')
# favicon: white mark on forest
src = Image.open(f'{ROOT}/assets/logo-white.png').convert('RGBA')
icon = Image.new('RGBA', (256, 256), (29, 40, 26, 255))
m = src.copy(); m.thumbnail((150, 228), Image.LANCZOS)
icon.alpha_composite(m, ((256 - m.width) // 2, (256 - m.height) // 2))
icon.resize((64, 64), Image.LANCZOS).save(f'{W}/favicon.png')
icon.resize((180, 180), Image.LANCZOS).save(f'{W}/apple-touch-icon.png')
shutil.copy(f'{ROOT}/assets/email-logo.png', f'{W}/email-logo.png')

# ---- single-file demo (no backend, #admin for the panel) ----
os.makedirs(f'{ROOT}/dist', exist_ok=True)
open(f'{ROOT}/dist/demo.html', 'w').write(page('', 'Kalendarz GRAB A GIT', f'<script>\n{js}\n</script>', inline_css=css))
print('built web/ and dist/demo.html')
