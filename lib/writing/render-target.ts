import type { RenderTargetInitFunction, Point } from "hanzi-writer";

// Hanzi Writer 3.7.3's default target installs global pointer-end listeners
// without a public disposer. The supported rendererOverride hook lets every
// listener share an AbortSignal, including document listeners.
export function createManagedTarget(
  signal: AbortSignal,
  onCancel: () => void = () => {},
): RenderTargetInitFunction<SVGSVGElement | SVGGElement> {
  let input: { kind: "mouse" } | { kind: "touch"; identifier: number } | null = null;
  function cancelInput() {
    if (!input) return;
    input = null;
    onCancel();
  }
  class Target {
    constructor(
      readonly node: SVGSVGElement | SVGGElement,
      readonly defs: SVGDefsElement,
    ) {}
    get svg() {
      return this.node;
    }
    getBoundingClientRect() {
      return this.node.getBoundingClientRect();
    }
    updateDimensions(width: number | string, height: number | string) {
      this.node.setAttribute("width", String(width));
      this.node.setAttribute("height", String(height));
    }
    createSubRenderTarget() {
      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      this.node.append(group);
      return new Target(group, this.defs);
    }
    _getMousePoint(event: MouseEvent): Point {
      const matrix = this.node.getScreenCTM();
      if (matrix) {
        const point = new DOMPoint(
          event.clientX,
          event.clientY,
        ).matrixTransform(matrix.inverse());
        return { x: point.x, y: point.y };
      }
      const bounds = this.node.getBoundingClientRect();
      return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    }
    _getTouchPoint(event: TouchEvent): Point {
      const identifier = input?.kind === "touch" ? input.identifier : undefined;
      const touch = Array.from(event.touches).find((touch) => touch.identifier === identifier) ?? event.touches[0];
      return this._getMousePoint({
        clientX: touch.clientX,
        clientY: touch.clientY,
      } as MouseEvent);
    }
    _eventify<T extends Event>(event: T, point: (event: T) => Point) {
      return {
        getPoint: () => point(event),
        preventDefault: () => event.preventDefault(),
      };
    }
    addPointerStartListener(
      callback: (event: { getPoint(): Point; preventDefault(): void }) => void,
    ) {
      this.node.addEventListener(
        "mousedown",
        (event) => {
          if (input || (event as MouseEvent).button !== 0) return;
          input = { kind: "mouse" };
          callback(
            this._eventify(event as MouseEvent, (event) =>
              this._getMousePoint(event),
            ),
          );
        },
        { signal },
      );
      this.node.addEventListener(
        "touchstart",
        (event) => {
          if (input) return;
          const touch = (event as TouchEvent).changedTouches[0];
          if (!touch) return;
          input = { kind: "touch", identifier: touch.identifier };
          callback(
            this._eventify(event as TouchEvent, (event) =>
              this._getTouchPoint(event),
            ),
          );
        },
        { signal, passive: false },
      );
    }
    addPointerMoveListener(
      callback: (event: { getPoint(): Point; preventDefault(): void }) => void,
    ) {
      this.node.addEventListener(
        "mousemove",
        (event) => {
          if (input?.kind !== "mouse") return;
          callback(
            this._eventify(event as MouseEvent, (event) =>
              this._getMousePoint(event),
            ),
          );
        },
        { signal },
      );
      this.node.addEventListener(
        "touchmove",
        (event) => {
          if (input?.kind !== "touch") return;
          const identifier = input.identifier;
          if (!Array.from((event as TouchEvent).changedTouches).some((touch) => touch.identifier === identifier)) return;
          callback(
            this._eventify(event as TouchEvent, (event) =>
              this._getTouchPoint(event),
            ),
          );
        },
        { signal, passive: false },
      );
    }
    addPointerEndListener(callback: () => void) {
      document.addEventListener("mouseup", (event) => {
        if (input?.kind !== "mouse" || event.button !== 0) return;
        input = null;
        callback();
      }, { signal });
      document.addEventListener("touchend", (event) => {
        if (input?.kind !== "touch") return;
        const identifier = input.identifier;
        if (Array.from(event.touches).some((touch) => touch.identifier === identifier)) return;
        input = null;
        callback();
      }, { signal });
      document.addEventListener("touchcancel", (event) => {
        if (input?.kind !== "touch") return;
        const identifier = input.identifier;
        if (!Array.from(event.touches).some((touch) => touch.identifier === identifier)) cancelInput();
      }, { signal });
      window.addEventListener("blur", cancelInput, { signal });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) cancelInput();
      }, { signal });
    }
  }
  return (element, width = 300, height = 300) => {
    const container =
      typeof element === "string" ? document.getElementById(element) : element;
    if (!container) throw new Error("Writing target is unavailable");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    svg.append(defs);
    container.append(svg);
    return new Target(svg, defs);
  };
}
