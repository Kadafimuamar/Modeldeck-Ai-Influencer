/**
 * Frontend configuration.
 *
 * The product name lives here so it can be changed in one place. The API base
 * is relative in development, where Vite proxies `/api` to the backend.
 */

export const PRODUCT = {
  name: "ModelDeck",
  tagline: "AI model studio — image, video and upscale, with consistent characters.",
} as const;

/**
 * The landing hero's arc of looks.
 *
 * Image paths are served from your own public assets. Point ARC_IMAGE_HOST
 * at your own CDN or static host before serving to real users — see docs/ASSETS.md.
 */
export interface ArcLook {
  /** Path under the image host. */
  file: string;
  name: string;
  /** Card accent colour. */
  accent: string;
}

export const ARC_IMAGE_HOST = "/assets/looks";

/** Portrait files (under /assets/influencers) featured on the landing wall. */
export const CAST_WALL: readonly string[] = [
  "ava",
  "diya",
  "veronica",
  "kavya",
  "alexa",
  "priya",
  "mei",
  "anya",
  "yuki",
  "cassia",
  "lena",
  "anaya",
];

export const ARC_LOOKS: readonly ArcLook[] = [  { file: "hero-london-cassia", name: "Cassia", accent: "rgba(255,45,138,.5)" },
  { file: "hero-beach-ava", name: "Ava", accent: "rgba(170,40,90,.55)" },
  { file: "hero-airport-nina", name: "Nina", accent: "rgba(130,60,220,.55)" },
  { file: "hero-saree-diya", name: "Diya", accent: "rgba(255,45,138,.5)" },
  { file: "hero-gym-tara", name: "Tara", accent: "rgba(255,110,170,.5)" },
  { file: "hero-pink-lyra", name: "Lyra", accent: "rgba(30,150,110,.45)" },
  { file: "hero-saree-priya", name: "Priya", accent: "rgba(30,150,110,.45)" },
  { file: "hero-rooftop-veronica", name: "Veronica", accent: "rgba(130,60,220,.55)" },
  { file: "hero-bedroom-ava1", name: "Ava", accent: "rgba(170,40,90,.55)" },
  { file: "hero-snow-anya", name: "Anya", accent: "rgba(255,110,170,.5)" },
  { file: "hero-mirror-ella", name: "Ella", accent: "rgba(220,90,40,.5)" },
  { file: "hero-saree-anaya", name: "Anaya", accent: "rgba(255,140,60,.45)" },
  { file: "hero-campus-maddie", name: "Maddie", accent: "rgba(200,150,90,.45)" },
  { file: "hero-robe-sofia", name: "Sofia", accent: "rgba(200,150,90,.45)" },
  { file: "hero-skyline-nyla", name: "Nyla", accent: "rgba(255,140,60,.45)" },
  { file: "hero-studio-ava", name: "Ava", accent: "rgba(130,60,220,.55)" },
  { file: "hero-boardwalk-alexa", name: "Alexa", accent: "rgba(170,40,90,.55)" },
  { file: "hero-mediterranean-valentina", name: "Valentina", accent: "rgba(220,90,40,.5)" },
];

/** Where a reference image is uploaded from the browser. */
export const UPLOAD_ENDPOINT = "/api/studio/uploads";

