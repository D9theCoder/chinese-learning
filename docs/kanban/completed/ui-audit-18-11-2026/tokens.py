import re,sys
css=open('app/styles/base.css').read()
def body(start):
    i=css.index('{',start);d=1;j=i+1
    while d: 
        d+= (css[j]=='{') - (css[j]=='}'); j+=1
    return css[i+1:j-1]
l=body(css.index(':root {'))
d=body(css.index(':root[data-theme="dark"]:not(:has([data-world-screen]))'))
P=lambda b:dict(re.findall(r'--([\w-]+)\s*:\s*([^;]+);',b))
light,dark=P(l),P(d)
dark_full={**light,**dark}
print(len(light),len(dark))
print("NO DARK OVERRIDE:",sorted(k for k in light if k not in dark and re.search(r'#|rgb|hsl|color-mix',light[k])))
def lum(h):
    h=h.lstrip('#')[:6]
    r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c:c/12.92 if c<=.03928 else ((c+.055)/1.055)**2.4
    return .2126*f(r)+.7152*f(g)+.0722*f(b)
def cr(a,b):
    la,lb=sorted((lum(a),lum(b)),reverse=True);return (la+.05)/(lb+.05)
def g(t,k):
    v=t.get(k,'').strip()
    for _ in range(3):
        m=re.fullmatch(r'var\(--([\w-]+)\)',v)
        if m:v=t.get(m.group(1),'').strip()
    return v if re.fullmatch(r'#[0-9a-fA-F]{6,8}',v) else None
pairs=[('primary','primary-edge'),('surface','control-edge'),('background','control-edge'),('muted','control-edge'),('accent','accent-edge'),('surface','control-border'),('background','control-border'),('muted','control-border'),('night','night-deep'),('surface','border'),('background','surface'),('background','muted'),('danger-background','danger-edge'),('success-background','success-edge'),('on-night','on-night-edge'),('surface','rule'),('surface','area-lessons-edge'),('surface','area-lessons'),('surface','area-quiz'),('surface','area-writing'),('surface','area-saved'),('surface','area-review'),('surface','selected-border'),('accent','selected-border'),('surface','focus'),('surface','muted-foreground'),('muted','muted-foreground'),('surface','pinyin-ink'),('surface','tone-1'),('surface','tone-2'),('surface','tone-3'),('surface','tone-4'),('accent','tone-1'),('accent','tone-2'),('accent','tone-3'),('accent','tone-4'),('info-background','info-text'),('success-background','success-text'),('warning-background','warning-text'),('danger-background','error-text'),('surface','cinnabar'),('surface','gold-deep'),('night','gold'),('night','on-night-muted')]
for nm,t in (('LIGHT',light),('DARK',dark_full)):
    print('==',nm)
    for a,b in pairs:
        x,y=g(t,a),g(t,b)
        print(f"  {a:20}{x or t.get(a,'?'):>10} | {b:18}{y or t.get(b,'?'):>10}  {cr(x,y):5.2f}" if x and y else f"  {a} | {b}: unresolved ({t.get(a)}, {t.get(b)})")
