"""Before/after contrast table for the S1 fixes. Run from this folder: python3 tables.py"""
from lib import *
S, BG, M, N, ND = '#1d1c19', '#141311', '#26241f', '#1e2538', '#101521'  # ND: dark --night-deep
NS = '#1f2a44'
thumb = mix('#e8e5df', S, .3); ntrack = mix('#ffffff', N, .08)
rows = [
 ("A1 dark control-edge on surface", cr('#0a0908', S), cr('#5a564e', S)),
 ("A1 dark accent-edge on accent", cr('#0e2419', '#1a3d2c'), cr('#3d7a5f', '#1a3d2c')),
 ("A1 dark danger-edge on danger bg", cr('#1f0e10', '#3b1e21'), cr('#8c4a50', '#3b1e21')),
 ("A1 dark success-edge on success bg", cr('#0b1f18', '#16352a'), cr('#2f7a5a', '#16352a')),
 ("A1 dark area-lessons-edge on surface", cr('#0e2419', S), cr('#3d7a5f', S)),
 ("A1 world night edge on night face", cr('#0b1120', NS), cr('#425078', NS)),
 ("A1 world accent-edge on accent", cr('#0e2419', '#1a3d2c'), cr('#3d7a5f', '#1a3d2c')),
 ("A1 world danger-edge on danger bg", cr('#1f0e10', '#3b1e21'), cr('#8c4a50', '#3b1e21')),
 ("A2 segmented thumb vs muted track", cr(S, M), cr(thumb, M)),
 ("A2 segmented thumb vs night-panel track", cr(S, ntrack), cr(thumb, ntrack)),
 ("A2 selected quiz chip vs idle chip", cr(S, ntrack), cr(thumb, ntrack)),
 ("A2 selected label on thumb", cr('#e8e5df', S), cr('#e8e5df', thumb)),
 ("A3 dark quiz paper vs night", cr('#142a2e', N), cr('#28464b', N)),
 ("A3 muted text on dark paper", cr('#aca89e', '#142a2e'), cr('#b8b4ab', '#28464b')),
 ("A3 seal glyph on dark cinnabar", cr('#142a2e', '#e2665e'), cr('#28464b', '#e2665e')),
 ("A3 tile edge (night-deep) vs dark paper", None, cr(ND, '#28464b')),
 ("A3 key badge light (correct)", cr('#ffffff', '#3f8a6f'), cr('#ffffff', '#2a6148')),
 ("A3 key badge light (idle)", cr('#5c5850', '#eaeae5'), cr('#1f2a44', '#eaeae5')),
 ("A3 key badge dark (correct)", cr('#ffffff', '#5fae92'), cr('#141c2e', '#5fae92')),
 ("A3 key badge dark (wrong)", cr('#ffffff', '#e2665e'), cr('#141c2e', '#e2665e')),
 ("A4 toast dark", cr('#ffffff', '#f0868a'), cr('#141311', '#f0868a')),
 ("A4 toast light", cr('#ffffff', '#a72d33'), cr('#ffffff', '#a72d33')),
 ("A5 boss CTA label", cr('#f4f4f0', '#e2665e'), cr('#ffffff', '#c8423b')),
 ("A6 glyph on gold tile (dark)", cr('#e8e5df', '#e3b54f'), cr('#141c2e', '#e3b54f')),
 ("A7 night panel rim vs ground", cr(mix('#ffffff', N, .1), BG), cr(mix('#ffffff', N, .28), BG)),
 ("A7 band button face vs danger band", cr(S, '#3b1e21'), cr(thumb, '#3b1e21')),
 ("A8 dark border vs surface (minimap)", cr('#35322c', S), cr('#888378', S)),
 ("A8 dark border vs surface (backup)", cr('#35322c', S), cr('#5a564e', S)),
 ("A9 item border vs night face", cr('#4a5470', NS), cr(mix('#b8b4ab', NS, .55), NS)),
 ("A9 item border vs ground", cr('#4a5470', ND), cr(mix('#b8b4ab', NS, .55), ND)),
]
print("| Check | Before | After |\n|---|---|---|")
for n, b, a in rows:
    print(f"| {n} | {'n/a' if b is None else f'{b:.2f}'} | {a:.2f} |")
