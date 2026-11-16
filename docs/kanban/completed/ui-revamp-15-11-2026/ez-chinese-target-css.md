# EZ Chinese: target primitive CSS (from the design-system artifact, Version 12)

Reference for the handoff `handoff-2026-11-15-ez-chinese.md`, Package B. Copied
from the artifact's component previews on 2026-11-15. Token names are the app's
CSS variables. Translate into the app's Tailwind v4 / `ui.css` conventions; do
not paste these classes verbatim.

## Card (paper, no outline)

```css
.card { background: var(--surface); border-radius: 16px; padding: 24px; }   /* no border */
.well { background: var(--muted); border-radius: var(--radius-control); padding: 12px 14px; }
```

## ListCard (link card: hover tint + nudging arrow, no edge)

```css
.lc { display:flex; align-items:center; gap:16px; padding:18px 16px 18px 22px;
      border-radius:16px; background:var(--surface); transition:background-color 130ms; }
.lc:hover { background: var(--vocabulary-hover); }
.lc:focus-visible { outline: 3px solid var(--focus); outline-offset: 4px; }
.lc svg { transition: translate 180ms cubic-bezier(.16,1,.3,1); color: var(--muted-foreground); }
@media (prefers-reduced-motion:no-preference) { .lc:hover svg { translate: 4px 0; color: var(--primary); } }
```

## Field

```css
.field { min-height:44px; border:1.5px solid var(--control-border); background:var(--muted);
         border-radius:var(--radius-control); padding:10px 12px; caret-color:var(--primary);
         transition: background-color 130ms, border-color 130ms, box-shadow 130ms; }
.field:focus, .group:focus-within { background:var(--surface); border-color:var(--primary);
         box-shadow: 0 0 0 1px var(--primary), 0 0 0 4px var(--accent); outline:0; }
.field:focus-visible { outline: 3px solid var(--focus); outline-offset: 5px; }
/* search group: icon + input + key hint + trailing submit, 52px tall (40px in header) */
.group { display:flex; align-items:center; gap:8px; min-height:52px; padding:0 8px 0 14px;
         border:1.5px solid var(--control-border); background:var(--muted); border-radius:var(--radius-control); }
.group input { flex:1; min-width:0; border:0; background:transparent; outline:0; }
.kbd { font:600 .75rem/1 var(--font-ui); color:var(--muted-foreground); border:1px solid var(--border);
       border-radius:6px; padding:4px 6px; }   /* use --radius-control-sm or similar token, not a literal */
```

## Segmented

```css
.seg { display:inline-flex; flex-wrap:wrap; gap:2px; padding:4px; border-radius:var(--radius-control); background:var(--muted); }
.seg button { min-width:44px; min-height:40px; padding:0 16px; border:0; border-bottom:2px solid transparent;
              border-radius:9px; background:transparent; color:var(--muted-foreground); font:600 .9rem/1.4 var(--font-ui); }
.seg button:hover { color: var(--primary); }
.seg button[aria-selected="true"], .seg button[aria-pressed="true"] {
  background:var(--surface); color:var(--primary); font-weight:650; border-bottom-color:var(--control-edge); }
```

## Status marks (replace StatusBadge pills)

```css
.mark { display:inline-flex; align-items:center; gap:6px; font-size:.875rem; }
.half { width:16px; height:16px; border:1px solid var(--selected-border);
        background:linear-gradient(to top, var(--accent) 50%, transparent 50%); }   /* in progress */
/* done: <Seal size="sm"> + words; done cleanly: seal + gold pip */
.pip  { width:8px; height:8px; rotate:45deg; background:var(--gold); margin-left:-2px; }
/* flagged: bookmark icon filled var(--destructive); partial: warning icon in var(--warning-text) */
/* not started: no mark */
```

## Notices (StudyAlert)

```css
/* helper: <p class="small muted">, no box */
.note { display:flex; gap:12px; align-items:flex-start; border-radius:var(--radius-control);
        padding:14px 16px; font-size:.875rem; }
.note .med { display:grid; place-items:center; width:28px; height:28px; border-radius:9px; color:var(--surface); }
.note b { display:block; font-weight:650; }
/* warning: background var(--warning-background); color var(--warning-text); medallion var(--warning-text) */
/* error (role=alert): background var(--danger-background); color var(--error-text); medallion var(--destructive);
   action button inside the note body */
```

## Bubble (floats without a scrim: neutral hairline, no shadow)

```css
.bub { max-width:320px; border:1px solid var(--border); border-radius:16px; background:var(--surface); padding:12px 14px; }
.bub .attr { font-size:.75rem; font-weight:650; letter-spacing:.04em; text-transform:uppercase; color:var(--muted-foreground); }
```

## BilingualLabel / content groups

No outline. Paper card; rows inside separated by a `border` hairline (a list).
