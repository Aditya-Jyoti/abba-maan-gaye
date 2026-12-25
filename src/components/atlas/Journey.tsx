"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { type Journey, type JourneyMoment, journeyPhotoSrc, smoothPath } from "@/lib/journeys";
import { applyZoom, type Point, type Zoom } from "@/lib/map";
import { homeHref, journeyHref } from "@/lib/routes";
import type { Viewport } from "./hooks";
import styles from "./Journey.module.css";
import mapStyles from "./MapScene.module.css";

/** A steam engine from above, facing right. Drawn in a 13x6.6 box, like the coaches. */
function Engine() {
  return (
    <svg viewBox="0 0 13 6.6" className={styles.carBody}>
      {/* Cowcatcher, running boards, then the boiler with its brass bands. */}
      <path d="M11 1.2 12.8 3.3 11 5.4Z" fill="#e9b949" stroke="#2e2420" strokeWidth=".5" strokeLinejoin="round" />
      <rect x=".6" y=".7" width="10.8" height="5.2" rx="1" fill="#a83a22" stroke="#2e2420" strokeWidth=".6" />
      <rect x="3.6" y="1.5" width="7.6" height="3.6" rx="1.6" fill="#3f4a4d" />
      <rect x="4" y="1.95" width="6.8" height=".9" rx=".45" fill="#7d8b8e" />
      <path d="M5.6 1.5V5.1M7.5 1.5V5.1" stroke="#e9b949" strokeWidth=".5" />
      <circle cx="9.4" cy="3.3" r="1.15" fill="#1f1815" stroke="#e9b949" strokeWidth=".45" />
      {/* Cab roof. */}
      <rect x=".3" y=".3" width="3.9" height="6" rx=".9" fill="#d9573a" stroke="#2e2420" strokeWidth=".6" />
      <rect x="1.1" y="1.5" width="2.2" height="3.6" rx=".5" fill="#ec8060" />
    </svg>
  );
}

function Coach({ last }: { last: boolean }) {
  return (
    <svg viewBox="0 0 13 6.6" className={styles.carBody}>
      <path d="M11.8 3.3H13.6" stroke="#2e2420" strokeWidth=".9" />
      <rect x=".5" y=".4" width="11.6" height="5.8" rx="1.1" fill="#4c8f3a" stroke="#2e2420" strokeWidth=".6" />
      {/* Windows down both sides, and a yellow roof with vents. */}
      <path d="M1.7 1.1H11M1.7 5.5H11" stroke="#e8f6ff" strokeWidth=".55" strokeDasharray="1.2 .7" />
      <rect x="1.1" y="1.75" width="10.4" height="3.1" rx=".8" fill="#f5d64a" />
      <rect x="1.5" y="2.05" width="9.6" height=".7" rx=".35" fill="#fdeb94" />
      <path d="M3.2 3.6H4.6M5.7 3.6H7.1M8.2 3.6H9.6" stroke="#b8922a" strokeWidth=".8" strokeLinecap="round" />
      {last && <path d="M.6 1.5V2.3M.6 4.3V5.1" stroke="#e23b2e" strokeWidth=".8" strokeLinecap="round" />}
    </svg>
  );
}

const COACHES = 3;
const PUFFS = 8;
const PUFF_SECONDS = 3.2;

/** A little engine and coaches following the line. CSS only: nothing runs per frame in JS. */
function Train({ path, scale, seconds, length }: { path: string; scale: number; seconds: number; length: number }) {
  // Each coach is the same animation started a little later, so the train bends with the track.
  // They are sized with transform because the scale property would scale the path as well.
  const gap = (seconds * 0.94 * 12.9 * scale) / length;
  const car = (i: number): CSSProperties => ({
    offsetPath: `path("${path}")`,
    transform: `scale(${scale.toFixed(3)})`,
    animationDuration: `${seconds}s`,
    animationDelay: `${(0.6 + i * gap).toFixed(2)}s`,
  });
  return (
    <div className={styles.train} aria-hidden>
      {Array.from({ length: COACHES }, (_, i) => (
        <span key={i} className={styles.car} style={car(i + 1)}>
          <Coach last={i === COACHES - 1} />
        </span>
      ))}
      {/* Last, so its smoke drifts over the coaches. */}
      <span className={styles.car} style={car(0)}>
        <Engine />
        {Array.from({ length: PUFFS }, (_, i) => (
          <span key={i} className={styles.puff} style={{ animationDuration: `${PUFF_SECONDS}s`, animationDelay: `${((-i * PUFF_SECONDS) / PUFFS).toFixed(2)}s` }} />
        ))}
      </span>
    </div>
  );
}

const lengthOf = (pts: Point[]) => pts.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

const TILTS = [-7, 5, 6, -5, -6, 8, 6];

/** The journey on the India map: a thin line with tiny pins. Click it to open the journey. */
export function JourneyLine({ journey, fit, back }: { journey: Journey; fit: number; back: boolean }) {
  const router = useRouter();
  const [hover, setHover] = useState(false);
  const path = smoothPath(journey.route);
  const open = () => router.push(journeyHref(journey.slug), { scroll: false });
  // Keeps pins and the train about the same size on screen however small the map is.
  const u = Math.max(1, 0.8 / fit);
  const tip = journey.route[Math.floor(journey.route.length / 2)];
  return (
    <div className={styles.line} style={{ animationDelay: back ? "0.1s" : "0.7s" }}>
      <svg viewBox="0 0 700 800" width="700" height="800" className={styles.svg}>
        <path d={path} className={styles.casing} strokeWidth={(hover ? 7 : 5.4) * u} />
        <path d={path} className={styles.rail} strokeWidth={(hover ? 3.2 : 2.4) * u} />
        {journey.moments.map((m) => (
          <circle key={m.id} cx={m.at[0]} cy={m.at[1]} r={1.7 * u} className={styles.tinyPin} strokeWidth={0.7 * u} />
        ))}
        <path
          d={path}
          className={styles.hit}
          strokeWidth={Math.max(12, 22 / fit)}
          role="link"
          tabIndex={0}
          aria-label={`${journey.title} by train, ${journey.date}`}
          onClick={open}
          onKeyDown={(e) => e.key === "Enter" && open()}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          onFocus={() => setHover(true)}
          onBlur={() => setHover(false)}
        />
      </svg>
      {journey.moments
        .filter((m) => m.photos.length)
        .map((m, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={m.id}
            src={journeyPhotoSrc(journey.slug, m.photos[0].name, "mini")}
            alt=""
            className={styles.mini}
            style={{ left: m.at[0] + (m.side === "left" ? -10 : 10) * u, top: m.at[1], scale: u, rotate: `${TILTS[i % TILTS.length] * 2}deg` }}
          />
        ))}
      <Train path={path} scale={1.05 * u} seconds={24} length={lengthOf(journey.route)} />
      {hover && (
        <div className={mapStyles.tooltip} style={{ left: tip[0], top: tip[1] - 14 }}>
          <span className={mapStyles.tooltipName}>{journey.title}</span>
          <span className={mapStyles.tooltipSub}>{journey.train}</span>
        </div>
      )}
    </div>
  );
}

/** A photo card's size in px at scale 1. */
const CARD_W = 116;
const CARD_H = 152;
const NOTE_W = 156;

type Placed = { moment: JourneyMoment; pin: Point; card: Point };

/**
 * Scatters the photos around the route. Wide screens use each moment's hand-picked spot;
 * phones have less room, so there they go down either side, straying in from the edge.
 */
function placeCards(journey: Journey, zoom: Zoom, { width: W, height, mobile, short, fitState: fit }: Viewport) {
  const H = short ? height : Math.max(height, 680); // .frame's min-height
  // Screen px to canvas.
  const x = (px: number) => 350 + (px - W / 2) / fit;
  const y = (px: number) => 400 + (px - H / 2) / fit;
  // Clear of the back button (top left) and the journey card (bottom right, or the full width on phones).
  const spans = mobile
    ? { left: [112, H - 138], right: [112, H - 138] }
    : short
      ? { left: [68, H - 10], right: [10, H - 10] }
      : { left: [112, H - 34], right: [40, H - 206] };

  const bySide = (side: "left" | "right") => journey.moments.filter((m) => m.side === side && m.photos.length);
  const pitch = Math.min(...(["left", "right"] as const).map((s) => (spans[s][1] - spans[s][0]) / bySide(s).length));
  const size = Math.min(mobile ? 0.76 : 1.12, pitch / (CARD_H + 6));
  const half = (CARD_W * size) / 2;
  // On its side, a phone shows the route left of the journey card (see phoneFrame).
  const middle = short ? (W - 236) / 2 : W / 2;
  const edge = (mobile || short ? middle : W / 2) - half - (mobile ? 8 : 20);
  const roomForNotes = edge - NOTE_W * size - 16;
  const notes = !mobile && !short && roomForNotes >= 320 * fit;

  const placed: Placed[] = (["left", "right"] as const).flatMap((side) => {
    const ms = bySide(side);
    const sign = side === "left" ? -1 : 1;
    if (!mobile && !short) {
      const most = (notes ? roomForNotes : edge) / fit;
      return ms.map((moment) => {
        const [dx, dy] = moment.spot ?? [sign * 320, applyZoom(moment.at, zoom)[1]];
        return { moment, pin: applyZoom(moment.at, zoom), card: [350 + Math.max(-most, Math.min(most, dx)), dy] as Point };
      });
    }
    const pins = ms.map((m) => applyZoom(m.at, zoom));
    const h = CARD_H * size;
    const [lo, hi] = [spans[side][0] + h / 2, spans[side][1] - h / 2];
    const step = Math.min(h + 14, (hi - lo) / Math.max(1, ms.length - 1));
    const at = pins.map((p) => Math.max(lo, Math.min(hi, H / 2 + (p[1] - 400) * fit)));
    for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + step);
    for (let i = at.length - 1; i >= 0; i--) at[i] = Math.min(at[i], i === at.length - 1 ? hi : at[i + 1] - step);
    return ms.map((moment, i) => ({ moment, pin: pins[i], card: [x(middle + sign * (edge - (moment.stray ?? 0))), y(at[i])] as Point }));
  });
  placed.sort((a, b) => journey.moments.indexOf(a.moment) - journey.moments.indexOf(b.moment));
  return { placed, scale: size / fit, notes };
}

type ViewProps = { journey: Journey; zoom: Zoom; viewport: Viewport; hidden: boolean; onOpen: (m: JourneyMoment) => void };

/** The opened journey, over its lifted states: the line, the train, and photos pinned where they happened. */
export function JourneyPins({ journey, zoom, viewport, hidden, onOpen }: ViewProps) {
  const pts = journey.route.map((p) => applyZoom(p, zoom));
  const path = smoothPath(pts);
  const { placed, scale, notes } = placeCards(journey, zoom, viewport);
  const u = (viewport.mobile || viewport.short ? 0.85 : 1) / Math.min(1, viewport.fitState);

  return (
    <div className={mapStyles.pins} style={{ opacity: hidden ? 0 : 1, transform: `scale(${hidden ? 0.85 : 1})` }}>
      <svg viewBox="0 0 700 800" width="700" height="800" className={mapStyles.routes}>
        {placed.map(({ moment, pin, card }) => (
          <line key={moment.id} x1={pin[0]} y1={pin[1]} x2={card[0]} y2={card[1]} className={styles.string} strokeWidth={1.2 * u} strokeDasharray={`${2 * u} ${3.5 * u}`} />
        ))}
        <path d={path} className={styles.casing} strokeWidth={17 * u} />
        <path d={path} className={styles.sleepers} strokeWidth={12.5 * u} strokeDasharray={`${2.2 * u} ${5 * u}`} />
        {/* Two rails: a wide line with its middle painted out, and the sleepers showing through. */}
        <path d={path} className={styles.rail} strokeWidth={8.5 * u} />
        <path d={path} className={styles.casing} strokeWidth={5 * u} />
        <path d={path} className={styles.sleepers} strokeWidth={5 * u} strokeDasharray={`${2.2 * u} ${5 * u}`} />
        {journey.stations.map((s) => {
          const [x, y] = applyZoom(s.at, zoom);
          return <circle key={s.name} cx={x} cy={y} r={5.4 * u} className={styles.station} strokeWidth={2.2 * u} />;
        })}
        {journey.moments.map((m) => {
          const [x, y] = applyZoom(m.at, zoom);
          return <circle key={m.id} cx={x} cy={y} r={3 * u} className={styles.tinyPin} strokeWidth={0.9 * u} />;
        })}
      </svg>

      {journey.stations.map((s) => {
        const [x, y] = applyZoom(s.at, zoom);
        return (
          <span key={s.name} className={`${styles.stationName} ${styles[s.side]}`} style={{ left: x, top: y, scale: u }}>
            <span>
              {s.name}
              {s.time && <b> {s.time}</b>}
            </span>
          </span>
        );
      })}

      {notes &&
        journey.moments
          .filter((m) => !m.photos.length)
          .map((m) => {
            const [x, y] = applyZoom(m.at, zoom);
            return (
              <span key={m.id} className={`${styles.stationName} ${styles.aside} ${styles[m.side]}`} style={{ left: x, top: y, scale: u }}>
                <span>
                  {m.title}, {m.note}
                </span>
              </span>
            );
          })}

      <Train path={path} scale={2.1 * u} seconds={26} length={lengthOf(pts)} />

      {placed.map(({ moment: m, card }, i) => (
        <div key={m.id} className={styles.spot} style={{ left: card[0], top: card[1], scale }}>
          <div className={styles.pop} style={{ animationDelay: `${200 + i * 110}ms` }}>
            <button
              type="button"
              className={styles.polaroid}
              style={{ "--tilt": `${TILTS[i % TILTS.length]}deg` } as CSSProperties}
              onClick={() => onOpen(m)}
              aria-label={`${m.title}, ${m.place}, ${m.time}`}
            >
              {/* Extra photos peek out from behind the first. */}
              {m.photos.slice(1).map((p, j) => (
                <span key={p.name} className={styles.behind} style={{ rotate: `${j ? 11 : -10}deg` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={journeyPhotoSrc(journey.slug, p.name, "thumb")} alt="" />
                </span>
              ))}
              <span className={styles.front}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={journeyPhotoSrc(journey.slug, m.photos[0].name, "thumb")} alt="" />
                <span className={styles.name}>{m.title}</span>
                <span className={styles.meta}>
                  {m.place}, {m.time}
                </span>
                <span className={`${styles.tape} ${styles[`tape${i % 3}`]}`} />
              </span>
            </button>
            {notes && (
              <p className={`${styles.note} ${m.side === "left" ? styles.noteLeft : styles.noteRight}`}
                style={{ width: NOTE_W, marginInline: m.photos.length > 1 ? 18 : 0 }}
              >
                {m.note}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Back button and the ticket in the corner. */
export function JourneyOverlay({ journey, hidden }: { journey: Journey; hidden: boolean }) {
  return (
    <div className={mapStyles.stateOverlay} style={{ opacity: hidden ? 0 : 1 }}>
      <Link href={homeHref} scroll={false} className={mapStyles.backButton}>
        <span className={mapStyles.backIcon} style={{ background: "#c4532f" }}>
          <span className={mapStyles.chevron} />
        </span>
        All of India
      </Link>
      <div className={`${mapStyles.tripsCard} ${styles.ticket}`}>
        <div className={mapStyles.tripsTape} />
        <span className={mapStyles.tripsKicker}>{journey.train}</span>
        <span className={styles.ticketTitle}>{journey.title}</span>
        <span className={styles.ticketMeta}>{journey.date}</span>
        <span className={styles.ticketMeta}>{journey.summary}</span>
      </div>
    </div>
  );
}

/** A moment's photos, full size. */
export function JourneyPhotos({ journey, moment, onClose }: { journey: Journey; moment: JourneyMoment; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog ref={ref} className={styles.dialog} aria-label={moment.title} onCancel={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.sheet}>
        <div className={styles.photos} style={{ "--ratio": moment.photos.reduce((n, p) => n + p.width / p.height, 0) } as CSSProperties}>
          {moment.photos.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.name} src={journeyPhotoSrc(journey.slug, p.name)} width={p.width} height={p.height} style={{ "--grow": p.width / p.height } as CSSProperties} alt={`${moment.title}, ${moment.place}`} />
          ))}
        </div>
        <div className={styles.sheetText}>
          <span className={styles.sheetTitle}>{moment.title}</span>
          <span className={styles.sheetMeta}>
            {moment.place}, {moment.time}
          </span>
          <p>{moment.note}</p>
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
    </dialog>
  );
}
