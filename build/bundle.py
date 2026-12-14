"""supabase/update.sql = every migration after the first; setup_full.sql = setup_all.sql + update.sql"""
import pathlib
R = pathlib.Path(__file__).resolve().parent.parent / 'supabase'
parts = [(R / 'migrations' / f).read_text().rstrip() + '\n' for f in sorted(x.name for x in (R / 'migrations').iterdir()) if f > '20261211']
(R / 'update.sql').write_text('\n'.join(parts))
(R / 'setup_full.sql').write_text((R / 'setup_all.sql').read_text().rstrip() + '\n\n' + (R / 'update.sql').read_text())
