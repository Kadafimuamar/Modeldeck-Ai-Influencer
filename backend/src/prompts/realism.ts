/**
 * Realism prompt engineering.
 *
 * Every image and video generation goes out with a shared photorealism
 * suffix appended at submit time — the same finish our own portraits are
 * generated with. The stored job always keeps the prompt the user actually
 * wrote; this only changes what the provider receives.
 *
 * The suffix is skipped when it would fight the request:
 * - upscale and understanding models (nothing to beautify),
 * - an empty prompt (provider contract, not our business),
 * - a prompt that explicitly asks for a stylised look,
 * - a prompt that already asks for photorealism.
 */

import type { ModelTask } from "../models/registry.js";

const GENERATION_TASKS: ModelTask[] = [
  "text-to-image",
  "image-to-image",
  "text-to-video",
  "image-to-video",
  "video-to-video",
];

/** Style words that mean "do not photoreal this for me". */
const STYLISED = /\b(cartoon|anime|manga|illustration|comic|drawing|sketch|painting|watercolor|watercolour|pixel art|pixelart|3d render|claymation|origami|sticker|vector art)\b/i;

const ALREADY_REAL = /photorealistic/i;

const SUFFIX =
  "ultra-photorealistic, natural skin texture with pores, realistic anatomy " +
  "and proportions, natural colors, professional photography, sharp focus, " +
  "4K detail. Avoid: cartoon, illustration, CGI, plastic skin, distorted " +
  "face, extra fingers, blurry, low resolution";

export const applyRealism = (
  prompt: string | undefined,
  task: ModelTask,
): string | undefined => {
  if (prompt === undefined) return undefined;
  const text = prompt.trim();
  if (text.length === 0) return prompt;
  if (!GENERATION_TASKS.includes(task)) return prompt;
  if (STYLISED.test(text)) return prompt;
  if (ALREADY_REAL.test(text)) return prompt;
  return `${text} ${SUFFIX}`;
};
