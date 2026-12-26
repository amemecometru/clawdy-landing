import * as React from "react";
import { ChevronLeft, ChevronRight, GripVertical } from "lucide-react";
import "./library-rail.css";

const MIN = 248;
const DEFAULT = 288;
const MAX = 560;
const KEY_STEP = 24;

function clampWidth(value: number, maximum: number) {
  return Math.max(Math.min(MIN, maximum), Math.min(value, maximum));
}

/** Desktop rail only. Mobile keeps the existing filter drawer. */
export function LibraryRail({ children }: { children: React.ReactNode }) {
  const [width, setWidth] = React.useState(DEFAULT);
  const [maximum, setMaximum] = React.useState(MAX);
  const [folded, setFolded] = React.useState(false);
  const rail = React.useRef<HTMLElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const drag = React.useRef<{ id: number; startX: number; startWidth: number } | null>(null);
  const panelId = React.useId();
  const displayWidth = clampWidth(width, maximum);

  React.useEffect(() => {
    const parent = rail.current?.parentElement;
    if (!parent) return;
    const measure = () => {
      const padding = getComputedStyle(parent);
      const inner = parent.clientWidth - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight);
      if (inner > 0) setMaximum(Math.max(MIN, Math.min(MAX, Math.floor(inner * 0.48))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  function toggle() {
    setFolded(value => !value);
    button.current?.focus();
  }

  function resize(event: React.PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    setWidth(clampWidth(active.startWidth + event.clientX - active.startX, maximum));
  }

  function finish(event: React.PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return (
    <aside
      ref={rail}
      className="skills-library-rail sticky top-4 hidden shrink-0 border border-shell/15 bg-pitch lg:block"
      aria-label="Skills filters"
      style={{ width: folded ? 48 : displayWidth }}
    >
      <div className="skills-library-rail-toolbar">
        <button
          ref={button}
          type="button"
          className="skills-library-rail-toggle"
          aria-label={folded ? "Expand skills sidebar" : "Fold skills sidebar"}
          aria-expanded={!folded}
          aria-controls={panelId}
          title={folded ? "Expand skills sidebar" : "Fold skills sidebar"}
          onClick={toggle}
        >
          {folded ? <ChevronRight size={18} aria-hidden /> : <ChevronLeft size={18} aria-hidden />}
        </button>
      </div>
      <div id={panelId} hidden={folded} className="skills-library-rail-scroll">
        {children}
      </div>
      {!folded && (
        <div
          className="skills-library-rail-resizer"
          role="separator"
          tabIndex={0}
          aria-label="Resize skills sidebar"
          aria-orientation="vertical"
          aria-controls={panelId}
          aria-valuemin={MIN}
          aria-valuemax={maximum}
          aria-valuenow={displayWidth}
          aria-valuetext={displayWidth + " pixels"}
          title="Drag or use arrow keys to resize"
          onPointerDown={event => {
            if (event.button !== 0 || drag.current) return;
            event.preventDefault();
            event.currentTarget.focus();
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { id: event.pointerId, startX: event.clientX, startWidth: displayWidth };
          }}
          onPointerMove={resize}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={() => { drag.current = null; }}
          onKeyDown={event => {
            const next = event.key === "ArrowLeft" ? displayWidth - KEY_STEP
              : event.key === "ArrowRight" ? displayWidth + KEY_STEP
              : event.key === "Home" ? MIN
              : event.key === "End" ? maximum
              : null;
            if (next === null) return;
            event.preventDefault();
            setWidth(clampWidth(next, maximum));
          }}
        >
          <GripVertical size={14} aria-hidden />
        </div>
      )}
    </aside>
  );
}
