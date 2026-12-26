import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Type,
} from "lucide-react";
import shell from "../../../design-briefs/media-generation-hermit-pose3-walking-the-line-0-642c1248-274a-4189-92ef-b43d09d3ce4b.webp";
import room from "../../../design-briefs/media-generation-hermit-pose1-warm-interior-tea-0-d2526de9-0751-4bad-ab25-762c693c6580.webp";
import geo from "../../../design-briefs/geo-hero.webp";
import "./workspace.css";

const palette = {
  obsidian: "#070606",
  graphite: "#171717",
  slate: "#313132",
  rail: "#383635",
  steel: "#888783",
  silver: "#c0c0c0",
  paper: "#f6f3eb",
  khaki: "#c9b892",
  sand: "#e7d9bd",
  rust: "#7e1900",
  clay: "#ad4224",
  ember: "#ec704c",
  apricot: "#ffb393",
  success: "#8fd6bb",
  warning: "#f3c36d",
  error: "#ff978f",
  focus: "#ffbc89",
};
type Tone = keyof typeof palette;
const tones: Tone[] = ["rust", "clay", "khaki", "silver", "slate", "obsidian"];
const works = [
  { title: "Shell studio", image: room, filter: "sepia(.34) saturate(.76)" },
  { title: "Mineral field", image: geo, filter: "grayscale(1)" },
  {
    title: "Walking the line",
    image: shell,
    filter: "grayscale(1) sepia(.52)",
  },
  { title: "After hours", image: room, filter: "grayscale(1)" },
  {
    title: "Ember crystal",
    image: geo,
    filter: "grayscale(1) sepia(1) saturate(4) hue-rotate(325deg)",
  },
];
function luminance(hex: string) {
  return [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return sum + w * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
}
function ink(hex: string) {
  const l = luminance(hex) + 0.05;
  return 1.05 / l >= l / 0.05
    ? { color: "#ffffff", ratio: 1.05 / l }
    : { color: "#000000", ratio: l / 0.05 };
}
function mix(a: string, b: string, f: number) {
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(a.slice(i, i + 2), 16) * (1 - f) +
            parseInt(b.slice(i, i + 2), 16) * f,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

export default function FlatStudio() {
  const [tone, setTone] = useState<Tone>("rust");
  const [title, setTitle] = useState("Form & field");
  const [work, setWork] = useState(0);
  const [light, setLight] = useState(26);
  const [size, setSize] = useState(48);
  const [playing, setPlaying] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [speed, setSpeed] = useState(24);
  const [status, setStatus] = useState("");
  const strip = useRef<HTMLDivElement>(null);
  const sample = useRef<HTMLDivElement>(null);
  const phase = useRef(0);
  const track = useRef(0);
  const active = works[work];
  const accent = palette[tone];
  const base = mix(accent, palette.sand, light / 100);
  const tokens = {
    ...palette,
    accent,
    "on-accent": ink(accent).color,
    surface: base,
    "on-surface": ink(base).color,
  };
  useEffect(() => {
    const old = document.title;
    document.title = "Flat Studio · Clawdy";
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => {
      if (media.matches) setPlaying(false);
    };
    media.addEventListener("change", stop);
    return () => {
      document.title = old;
      media.removeEventListener("change", stop);
    };
  }, []);
  useEffect(() => {
    const rail = strip.current!,
      tile = sample.current!;
    let id = 0,
      last = 0;
    function frame(now: number) {
      const dt = last ? Math.min(60, now - last) / 1000 : 0;
      last = now;
      if (playing) {
        phase.current += dt * 0.62;
        if (
          !rail.matches(":hover,:focus-within") &&
          !document.hidden &&
          rail.getBoundingClientRect().top < innerHeight
        ) {
          track.current = (track.current + speed * dt) % (rail.scrollWidth / 2);
          rail.scrollLeft = track.current;
        }
      }
      const f = Math.min(
        1,
        Math.max(
          0,
          light / 100 + (playing ? 0.33 * Math.sin(phase.current) : 0),
        ),
      );
      const bg = mix(accent, palette.sand, f),
        fg = ink(bg);
      tile.style.backgroundColor = bg;
      tile.style.color = fg.color;
      tile.style.setProperty("--sample-bg", bg);
      tile.style.setProperty("--position", String(f * 100) + "%");
      const reading = bg.toUpperCase() + "  /  " + fg.ratio.toFixed(2) + "∶1";
      const label = tile.querySelector("output")!;
      if (label.textContent !== reading) label.textContent = reading;
      if (playing) id = requestAnimationFrame(frame);
    }
    frame(performance.now());
    return () => cancelAnimationFrame(id);
  }, [accent, playing, speed, light]);
  function shift(n: number) {
    const rail = strip.current!,
      half = rail.scrollWidth / 2;
    setPlaying(false);
    track.current =
      (rail.scrollLeft +
        half +
        n * rail.children[0].getBoundingClientRect().width) %
      half;
    rail.scrollLeft = track.current;
  }
  function download() {
    const css =
      ":root {\n" +
      Object.entries(tokens)
        .map(([k, v]) => "  --flat-" + k + ": " + v + ";")
        .join("\n") +
      "\n  --flat-display: " +
      size +
      "px;\n  --flat-rule: 1px;\n  --flat-radius: 0;\n}\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([css], { type: "text/css" }));
    a.download = "clawdy-flat.css";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setStatus("CSS exported");
  }
  return (
    <main className="flat" data-running={playing}>
      <header>
        <a
          href={location.protocol === "file:" ? "#" : "/"}
          className="flat-brand"
        >
          <i />
          clawdy
        </a>
        <span className="flat-path">/　Flat Studio</span>
        <div className="flat-tools">
          <button
            aria-label="Reset workspace"
            title="Reset workspace"
            onClick={() => {
              setLight(26);
              setTone("rust");
              setWork(0);
              setTitle("Form & field");
              setSize(48);
              setSpeed(24);
              track.current = 0;
              strip.current!.scrollLeft = 0;
              phase.current = 0;
              setPlaying(
                !matchMedia("(prefers-reduced-motion: reduce)").matches,
              );
              setStatus("Workspace reset");
            }}
          >
            <RotateCcw />
          </button>
          <button className="flat-export" onClick={download}>
            <ArrowDownToLine />
            Export CSS
          </button>
        </div>
      </header>
      <div className="flat-heading">
        <h1>Workspace</h1>
        <small role="status">{status || "01 / Material study"}</small>
      </div>
      <div className="flat-grid" onChange={() => setStatus("")}>
        <section
          className="flat-poster"
          aria-label="Poster preview"
          style={{ background: accent }}
        >
          <img
            src={active.image}
            style={{ filter: active.filter }}
            alt={active.title}
          />
          <div className="flat-caption">
            <small>Clawdy　/　0{work + 1}</small>
            <h2 style={{ fontSize: "min(" + size + "px, 12vw)" }}>
              {title.trim() || active.title}
            </h2>
          </div>
        </section>
        <section className="flat-panel">
          <div className="flat-panel-title">
            <h2>Palette</h2>
            <small>{accent}</small>
          </div>
          <div className="flat-tones">
            {tones.map((t) => (
              <button
                key={t}
                title={t}
                aria-label={t}
                aria-pressed={t === tone}
                style={{ background: palette[t], color: ink(palette[t]).color }}
                onClick={() => {
                  setTone(t);
                  setStatus("");
                }}
              >
                {t === tone && <Check />}
              </button>
            ))}
          </div>
          <label>
            <span>
              <Sun />
              Lightness
            </span>
            <input
              aria-label="Lightness"
              type="range"
              min="0"
              max="100"
              value={light}
              onChange={(e) => setLight(+e.target.value)}
            />
          </label>
        </section>
        <section
          className="flat-sample"
          ref={sample}
          style={{ background: base, color: ink(base).color }}
        >
          <div>
            <small>Adaptive ink</small>
            <strong>Aa</strong>
            <output aria-live="off" />
          </div>
        </section>
        <section className="flat-panel">
          <div className="flat-panel-title">
            <h2>Typography</h2>
            <small>{size}px</small>
          </div>
          <input
            className="flat-input"
            aria-label="Poster title"
            maxLength={28}
            value={title}
            placeholder={active.title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <label>
            <span>
              <Type />
              Size
            </span>
            <input
              type="range"
              min="24"
              max="64"
              value={size}
              onChange={(e) => setSize(+e.target.value)}
            />
          </label>
        </section>
        <section className="flat-panel">
          <div className="flat-panel-title">
            <h2>Motion</h2>
            <small>{speed} px/s</small>
          </div>
          <div className="flat-wave" aria-hidden="true">
            {Array.from({ length: 48 }, (_, i) => (
              <i
                key={i}
                style={{
                  height: 20 + 72 * Math.sin(i * 0.17) ** 2 + "%",
                  animationDelay: -i * 0.084 + "s",
                }}
              />
            ))}
          </div>
          <label>
            <span>Speed</span>
            <input
              type="range"
              min="8"
              max="70"
              value={speed}
              onChange={(e) => setSpeed(+e.target.value)}
            />
          </label>
        </section>
      </div>
      <div className="flat-bar">
        <h2>Image reel</h2>
        <small>Choose a cover</small>
        <div className="flat-tools">
          <button aria-label="Previous image" onClick={() => shift(-1)}>
            <ChevronLeft />
          </button>
          <button
            aria-label={playing ? "Pause motion" : "Play motion"}
            onClick={() => {
              track.current =
                strip.current!.scrollLeft % (strip.current!.scrollWidth / 2);
              setPlaying(!playing);
            }}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button aria-label="Next image" onClick={() => shift(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div
        className="flat-strip"
        ref={strip}
        onFocusCapture={() => setPlaying(false)}
        onPointerDown={(e) => {
          if (e.pointerType === "touch") setPlaying(false);
        }}
        onWheel={(e) => {
          if (e.deltaX) setPlaying(false);
        }}
      >
        {[...works, ...works].map((w, i) => (
          <button
            key={i}
            tabIndex={i < works.length ? 0 : -1}
            onMouseDown={(e) => {
              if (i >= works.length) e.preventDefault();
            }}
            aria-hidden={i >= works.length || undefined}
            aria-pressed={i % works.length === work}
            onClick={() => {
              setWork(i % works.length);
              setStatus(w.title);
            }}
          >
            <img src={w.image} alt="" style={{ filter: w.filter }} />
            <span>{w.title}</span>
          </button>
        ))}
      </div>
      <footer>
        Flat Studio　 /　 Local preview{" "}
        {location.protocol !== "file:" && <a href="/studio">Open Studio ↗</a>}
      </footer>
    </main>
  );
}
