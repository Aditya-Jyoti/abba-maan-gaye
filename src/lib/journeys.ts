import { map, type PhoneFrame, type Point, type Zoom } from "@/lib/map";

/** Longitude and latitude to map canvas coordinates (same fit as scripts/build-districts.py). */
const project = (lon: number, lat: number): Point => [
  22.29507262 * lon - 1495.12411251,
  -1277.50189118 * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) + 921.21400235,
];

export type JourneyPhoto = { name: string; width: number; height: number };

export type JourneyMoment = {
  id: string;
  title: string;
  place: string;
  time: string;
  /** A line of text beside the photo. */
  note: string;
  at: Point;
  /** Without photos, the moment is only a small label on the map. */
  photos: JourneyPhoto[];
  /** Which side of the route the photo goes on. */
  side: "left" | "right";
  /** Where the photo sits on wide screens: canvas px right of the middle, and down from the top. */
  spot?: Point;
  /** On phones, how far in from the screen's edge the photo strays, px. */
  stray?: number;
};

export type JourneyStation = { name: string; at: Point; side: "left" | "right"; time?: string };

export type Journey = {
  slug: string;
  title: string;
  train: string;
  date: string;
  summary: string;
  /** States lifted out of the map together when the journey is opened. */
  states: string[];
  /** The line's shape, start to end. */
  route: Point[];
  stations: JourneyStation[];
  moments: JourneyMoment[];
};

const portrait = (name: string): JourneyPhoto => ({ name, width: 842, height: 1122 });

const NZM = project(77.254, 28.588);
const KOTA = project(75.881, 25.223);
const RATLAM = project(75.05, 23.34);
const VADODARA = project(73.181, 22.311);
const SURAT = project(72.841, 21.205);
const VASAI = project(72.832, 19.383);
const PUNE = project(73.874, 18.529);
const PIYALA = project(77.35, 28.25);
const KHANDIP = project(76.85, 26.6);
const JEKOT = project(74.17, 22.8);
const SANJAN = project(72.82, 20.2);
/** Not a named place: roughly where the train was, between Kota and Ratlam. */
const SECOND_TEA = project(75.52, 23.8);

export const JOURNEYS: Journey[] = [
  {
    slug: "delhi-pune",
    title: "Delhi to Pune",
    train: "12264 Duronto Express",
    date: "24-25 Dec 2026",
    summary: "1,520 km, 06:20 to 03:15",
    states: ["delhi", "haryana", "uttar-pradesh", "rajasthan", "madhya-pradesh", "gujarat", "dadra-and-nagar-haveli-and-daman-and-diu", "maharashtra"],
    route: [
      NZM,
      PIYALA,
      project(77.67, 27.48), // Mathura
      project(77.29, 26.91), // Bayana
      KHANDIP,
      project(76.36, 26.02), // Sawai Madhopur
      KOTA,
      project(75.64, 24.19), // Shamgarh
      SECOND_TEA,
      RATLAM,
      JEKOT,
      project(73.61, 22.78), // Godhra
      VADODARA,
      project(73.0, 21.71), // Bharuch
      SURAT,
      SANJAN,
      VASAI,
      project(73.13, 19.24), // Kalyan
      project(73.41, 18.75), // Lonavala
      PUNE,
    ],
    stations: [
      { name: "Delhi", at: NZM, side: "right", time: "06:20" },
      { name: "Kota", at: KOTA, side: "right" },
      { name: "Ratlam", at: RATLAM, side: "right" },
      { name: "Vadodara", at: VADODARA, side: "right" },
      { name: "Surat", at: SURAT, side: "right" },
      { name: "Vasai Road", at: VASAI, side: "right" },
      { name: "Pune", at: PUNE, side: "right", time: "03:15" },
    ],
    moments: [
      { id: "tea", title: "Morning tea", place: "Piyala", time: "07:17", note: "Kinda bland, but not bad if you let it sit.", at: PIYALA, photos: [portrait("tea")], side: "left", spot: [-235, 150], stray: 44 },
      {
        id: "breakfast",
        title: "Breakfast",
        place: "Khandip",
        time: "08:40",
        note: "Omelette, cutlets, peas and sauce, all in one sandwich.",
        at: KHANDIP,
        photos: [portrait("breakfast-1"), { name: "breakfast-2", width: 1000, height: 750 }, portrait("breakfast-3")],
        side: "right", spot: [300, 145], stray: 0,
      },
      { id: "samosa", title: "Samosa & Coke", place: "Kota", time: "12:20", note: "Old and vile. God save my stomach.", at: KOTA, photos: [portrait("samosa")], side: "left", spot: [-395, 262], stray: 2 },
      { id: "second-tea", title: "Second tea", place: "", time: "13:22", note: "very watered down", at: SECOND_TEA, photos: [], side: "right" },
      { id: "lunch", title: "Lunch", place: "Ratlam", time: "13:50", note: "Really tasty! And there was ice cream.", at: RATLAM, photos: [portrait("lunch")], side: "left", spot: [-225, 398], stray: 4 },
      { id: "snacks", title: "Evening snacks", place: "Jekot", time: "17:00", note: "Kachori: so much dough. Only edible because it's deep fried.", at: JEKOT, photos: [portrait("snacks")], side: "right", spot: [415, 380], stray: 8 },
      { id: "ordered", title: "Maggi & pav bhaji", place: "Vadodara", time: "18:57", note: "Super bland Maggi, so the bhaji went in with it.", at: VADODARA, photos: [portrait("ordered")], side: "left", spot: [-370, 585], stray: 18 },
      { id: "dinner", title: "Dinner", place: "Sanjan", time: "21:18", note: "Same as lunch, literally. The ice cream was good.", at: SANJAN, photos: [portrait("dinner")], side: "right", spot: [240, 515], stray: 42 },
    ],
  },
];

export const findJourney = (slug: string | null) => JOURNEYS.find((j) => j.slug === slug) ?? null;

export const journeyPhotoSrc = (slug: string, name: string, size?: "thumb" | "mini") =>
  `/journeys/${slug}/${name}${size ? `-${size}` : ""}.webp`;

/** Smooth path passing through every point (Catmull-Rom). */
export function smoothPath(pts: Point[]): string {
  const n = (v: number) => v.toFixed(2);
  return pts.reduce((d, p, i) => {
    if (!i) return `M${n(p[0])} ${n(p[1])}`;
    const [a, b, c] = [pts[Math.max(0, i - 2)], pts[i - 1], pts[Math.min(pts.length - 1, i + 1)]];
    const c1 = [b[0] + (p[0] - a[0]) / 6, b[1] + (p[1] - a[1]) / 6];
    const c2 = [p[0] - (c[0] - b[0]) / 6, p[1] - (c[1] - b[1]) / 6];
    return `${d}C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${n(p[0])} ${n(p[1])}`;
  }, "");
}

/** Frames the whole route in the canvas, between the photos either side of it. */
export function journeyZoom(journey: Journey, phone?: PhoneFrame): Zoom {
  const xs = journey.route.map((p) => p[0]);
  const ys = journey.route.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let [cx, cy, w, h] = [map.w / 2, 400, 400, 530];
  if (phone) {
    const [ax0, ay0, ax1, ay1] = phone.area;
    [cx, cy, w, h] = [(ax0 + ax1) / 2, (ay0 + ay1) / 2, (ax1 - ax0) * 0.43, (ay1 - ay0) * 0.84];
  }
  const k = Math.min(w / (x1 - x0), h / (y1 - y0));
  return { k, tx: cx - (k * (x0 + x1)) / 2, ty: cy - (k * (y0 + y1)) / 2 };
}
