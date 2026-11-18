from lib import *
S='#1d1c19';BG='#141311';M='#26241f';N='#1e2538';ND='#141c2e';NS='#1f2a44'
print('surface vs bg',cr(S,BG),'muted vs surface',cr(M,S),'night vs bg',cr(N,BG), 'night vs surface', cr(N,S))
for c in ['#4d4a43','#524f47','#57534b','#5a564e']:
    print('control-edge',c,'vs surface %.2f bg %.2f muted %.2f'%(cr(c,S),cr(c,BG),cr(c,M)))
for c in ['#3f8f6b','#4a9e78','#2f6f52','#3d7a5f']:
    print('accent-edge',c,'vs accent #1a3d2c %.2f'%cr(c,'#1a3d2c'))
for c in ['#8c4a50','#9a5258','#a35a60']:
    print('danger-edge',c,'vs #3b1e21 %.2f'%cr(c,'#3b1e21'))
for c in ['#2f7a5a','#3a8a68','#3f8f6b']:
    print('success-edge',c,'vs #16352a %.2f'%cr(c,'#16352a'))
for c in ['#3f8f6b','#4a9e78','#5fb58c']:
    print('area-lessons-edge',c,'vs surface %.2f'%cr(c,S))
print('primary-edge #a8a399 vs primary #e8e5df %.2f'%cr('#a8a399','#e8e5df'))
for c in ['#3a466a','#425078','#46557f']:
    print('night edge',c,'vs night %.2f nightdeep %.2f'%(cr(c,NS),cr(c,ND)))
