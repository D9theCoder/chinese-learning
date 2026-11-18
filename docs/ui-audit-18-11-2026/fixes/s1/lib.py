"""WCAG contrast helpers for the S1 dark-token fixes."""
def _rgb(h):
    h = h.lstrip('#')
    return [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
def lum(h):
    f = lambda c: c / 12.92 if c <= .03928 else ((c + .055) / 1.055) ** 2.4
    r, g, b = _rgb(h)
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)
def cr(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + .05) / (lb + .05)
def mix(a, b, pa):
    """sRGB-space mix of hex a (pa share) and b."""
    x, y = _rgb(a), _rgb(b)
    return '#' + ''.join(f"{round((pa*p+(1-pa)*q)*255):02x}" for p, q in zip(x, y))
