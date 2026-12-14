#!/usr/bin/env node
/**
 * Batch-generate the 56-image collection through HiAPI.
 * Each entry = MASTER style + one variation. Skips files that already exist.
 * Run: node scripts/collection.mjs [--only mk-rhea]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://api.hiapi.sh";
const OUT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", ".tmp", "hiapi-collection");

const MASTER = `fictional adult woman, approximately 26 years old, captivating eyes, naturally full lips, realistic skin texture with visible pores, soft glamorous makeup, subtle smoky eyes, softly blushed cheeks and glossy nude lips, premium stylish feminine figure-flattering clothing appropriate to the location, tastefully sensual styling with appropriate coverage, graceful confident naturally alluring body language, relaxed shoulders, elegant posture, expressive hands, captivating direct eye contact, subtle seductive smile, soft golden-hour window light or cinematic environmental lighting, flattering facial highlights, natural shadows, realistic skin tones, subtle hair highlights, 50mm portrait lens, eye-level, 3:4 upper-body portrait, shallow depth of field, creamy bokeh, tack-sharp eyes, ultra-photorealistic luxury fashion editorial, high-end Instagram influencer photography, sophisticated sensual glamour, natural anatomy, realistic proportions, detailed fabric textures, professional photography, natural colors, 4K, naturally curvy feminine proportions with defined waist, realistic body proportions, flattering fashion-forward neckline such as sweetheart, deep V-neck, elegant off-shoulder or wrap-style where appropriate to the outfit, tasteful naturally visible cleavage where appropriate, no nudity, figure-hugging where appropriate with waist-defining cut, elegant silhouette, high-end glamour model, sophisticated Instagram influencer, elegant rather than vulgar`;

const NEG = `Avoid: cartoon, illustration, CGI, plastic skin, excessive retouching, distorted face, asymmetrical eyes, extra fingers, malformed hands, unnatural anatomy, blurry eyes, low resolution, nudity, lingerie, explicit exposure, artificial body proportions, text, watermark, logo, beauty filter`;

const V = (file, subject, outfit, pose, setting, aspect = "3:4") => ({ file, subject, outfit, pose, setting, aspect });

// prettier-ignore
const JOBS = [
  V("mk-rhea.jpg", "fictional adult woman 27, heart-shaped face, wide-set hazel eyes, straight nose, full lips, light freckles across nose, long luxurious auburn wavy hair", "champagne satin off-shoulder dress", "sitting elegantly on a luxury bedroom chair, one hand touching her hair", "warm beige luxury hotel suite, blurred background"),
  V("mk-liora.jpg", "fictional adult woman 29, oval face with high cheekbones, deep blue almond eyes, straight refined nose, natural pink lips, straight platinum blonde hair, elegant minimal makeup", "fitted white luxury top and elegant cream satin skirt", "standing near a large window, looking confidently at camera", "minimalist luxury hotel bedroom, white and silver interiors"),
  V("mk-nyla.jpg", "fictional adult woman 26, round face with soft jawline, dark brown upward-almond eyes, broad nose, full lips, small mole above lip, medium skin tone, curly dark brown ponytail", "stylish fitted athleisure set with sophisticated cropped jacket", "standing confidently, one hand resting on waist", "luxury urban rooftop, city skyline, golden-hour sunlight"),
  V("mk-orla.jpg", "fictional adult woman 30, square jaw with soft edges, green eyes with slight downward tilt, button nose, thin lips, copper-red bob haircut, natural freckles", "fitted elegant rust-coloured dress with fashionable denim jacket", "sitting at an outdoor cafe, looking over shoulder", "European cafe street, warm daytime bokeh"),
  V("mk-astrid.jpg", "long straight blonde hair, blue eyes", "elegant fitted pastel-blue satin dress", "standing beside a bedroom window, relaxed shoulders", "bright luxury Scandinavian bedroom"),
  V("mk-selene.jpg", "long black hair, sophisticated makeup", "elegant fitted black off-shoulder evening dress", "seated gracefully, direct captivating eye contact", "dark luxury studio, cinematic rim lighting"),
  V("mk-ines.jpg", "wavy dark hair, hoop earrings", "elegant fitted floral summer dress", "standing among flowers, gently touching her hair", "luxury garden, soft sunlight and greenery"),
  V("mk-sienna.jpg", "tan skin, long brown balayage hair", "premium fitted black gym set, tasteful athletic styling", "standing beside gym equipment, confident expression", "modern luxury fitness studio"),
  V("mk-mila.jpg", "shoulder-length brown hair", "stylish oversized knit sweater with fitted bottoms", "sitting comfortably on a cafe sofa, holding a coffee", "luxury coffee shop, warm ambient lighting"),
  V("mk-cora.jpg", "blonde messy bun", "stylish fitted striped shirt with elegant casual trousers", "relaxed sitting pose on a modern sofa", "beautiful contemporary living room"),
  V("mk-eden.jpg", "long dark wavy hair", "elegant fitted emerald-green dress", "standing gracefully, one hand touching hair", "beautiful green park, cinematic spring sunlight"),
  V("mk-yara.jpg", "fictional adult woman 30, oval face, dark brown eyes with heavy lashes, warm olive skin, dark hijab-style modest covering framing the face, fully covered hair", "elegant tailored long coat, sophisticated modest layering, full coverage", "confident walking pose, looking toward camera", "luxury city street, upscale architecture"),
  V("arc-lyra.jpg", "fictional adult woman 26, round face, dewy skin, hazel doe eyes, button nose, glossy lips, long chestnut hair, dewy makeup", "elegant fitted dusty-pink satin dress", "seated on a studio chair, graceful shoulder angle", "luxury pastel-pink photography studio"),
  V("arc-reese.jpg", "fictional adult woman 34, angular square face, sharp jawline, grey eyes, thin lips, short pixie brown haircut", "sophisticated fitted black top and tailored blazer", "standing beside an office window", "premium modern office with city views"),
  V("arc-brynn.jpg", "fictional adult woman 28, long face, green eyes, freckles, straight nose, full lips, long ginger waves", "elegant white satin blouse and fitted pencil skirt", "sitting beside a bookshelf, looking directly at camera", "luxury private library"),
  V("cassia.jpg", "fictional adult woman 29, oval face, dark almond-shaped eyes, straight nose, natural lips, small beauty mark on cheek, long straight black hair", "tailored beige trench coat over a fitted elegant dress", "walking confidently toward camera", "London luxury shopping street"),
  V("alexa.jpg", "fictional adult woman 27, sun-kissed skin, wide blue eyes, beach freckles, wide genuine smile, blonde beach waves", "flowing elegant summer dress with tasteful neckline", "standing on beach boardwalk, wind moving her hair", "luxury beachfront resort, golden sunset"),
  V("veronica.jpg", "fictional adult woman 33, sharp V-shaped face, smoky dark eyes, deep red full lips, sleek dark bob", "elegant fitted black evening dress", "seated confidently, direct seductive eye contact", "luxury city rooftop at night, cinematic bokeh"),
  V("anya.jpg", "fictional adult woman 26, round soft face, pale skin, light grey eyes, straight small nose, long blonde hair", "elegant white fitted winter knit dress", "standing beside a snowy balcony window", "luxury mountain hotel, snowy landscape"),
  V("valentina.jpg", "fictional adult woman 30, olive skin, heart-shaped face, wide brown eyes, strong brows, full lips, long curly black hair", "stylish fitted yellow summer dress", "walking through an old-town street, looking back", "Mediterranean architecture, warm daylight"),
  V("maddie.jpg", "fictional adult woman 24, fresh youthful adult glow, round cheeks, hazel eyes, straight nose, light brown ponytail, sporty minimal makeup", "fitted premium sporty jacket and stylish leggings", "standing confidently with a relaxed smile", "beautiful university campus, autumn background"),
  // Ava collection — same identity throughout
  V("ava-p1.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "elegant fitted grey knit dress", "natural mirror selfie, phone held elegantly", "luxury bedroom, soft daylight"),
  V("ava-p2.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "white fitted casual top and satin lounge trousers", "standing beside kitchen counter, holding coffee", "modern luxury kitchen, morning sunlight"),
  V("ava-p3.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "stylish denim jacket and fitted casual top", "outdoor walking pose, one hand adjusting cap", "beautiful park trail"),
  V("ava-p4.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "elegant fitted black evening dress", "sitting at a restaurant table, confident eye contact", "upscale restaurant, warm evening lighting"),
  V("ava-p5.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "premium fitted black athletic set and zip-up jacket", "standing beside gym equipment, adjusting ponytail", "modern luxury gym"),
  V("ava-p6.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "elegant full-coverage beach cover-up over tasteful swimwear", "standing beside the sea, hair moving in the breeze", "luxury beach resort, sunset"),
  V("ava-p7.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "sophisticated fitted blouse and tailored office skirt", "standing beside desk, relaxed confident posture", "premium coworking office"),
  V("ava-p8.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "elegant fitted evening sweater dress", "standing on balcony, looking toward camera", "luxury city apartment, night skyline"),
  V("ava-r1.jpg", "AVA IDENTITY: fair skin with light freckles, green eyes, long wavy auburn hair, slim shoulders", "elegant fitted red fashion top", "standing confidently, one hand on waist", "rooftop city view, bright afternoon"),
  V("spicy-banner/01.jpg", "fictional adult woman 27, oval face, smoky brown eyes, full lips, small nose, long dark wavy hair", "champagne-satin robe tied at waist, tasteful off-shoulder neckline, full coverage", "sitting on luxury bed, hand touching hair", "luxury bedroom, warm cinematic light"),
  V("spicy-banner/02.jpg", "fictional adult woman 29, fair skin, round soft face, blue eyes, straight nose, blonde waves with side part", "elegant champagne silk pajama set, full coverage", "standing near hotel window", "premium modern hotel suite"),
  V("spicy-banner/04.jpg", "fictional adult woman 31, square jaw, mature elegant features, brown eyes, straight dark brows, brunette sleek hair", "sophisticated fitted evening gown", "sitting gracefully on a luxury lounge sofa", "upscale hotel lounge, moody lighting"),
  V("spicy-banner-03.jpg", "fictional adult woman 28, freckled fair skin, green eyes, sharp cheekbones, red hair in loose waves", "elegant fitted cocktail dress", "walking confidently, looking back toward camera", "neon city street, cinematic night bokeh"),
  V("gallery/spicy-01.jpg", "fictional adult woman 26, heart face, dark eyes, full lips, long dark hair with curtain bangs, soft glam", "elegant fitted casual-chic dress", "sitting on a luxury living-room sofa", "modern upscale living room"),
  V("gallery/spicy-02.jpg", "fictional adult woman 30, oval face, warm tan skin, hazel eyes, straight nose, brunette loose bun, natural makeup", "flattering pastel summer dress", "standing on balcony, hand touching hair", "luxury balcony with plants"),
  V("gallery/spicy-03.jpg", "fictional adult woman 27, long face, grey eyes, thin lips, beauty mark near lip, dark wavy hair", "high-waisted jeans and fitted elegant crop sweater", "confident street-fashion pose", "upscale city shopping district"),
  V("gallery/spicy-04.jpg", "fictional adult woman 28, athletic oval face, high cheekbones, brown eyes in ponytail, brunette athletic ponytail", "premium fitted athletic outfit", "standing beside home gym equipment", "luxury home fitness studio"),
  V("gallery/spicy-05.jpg", "fictional adult woman 32, round warm face, green eyes, freckles, auburn waves with volume", "elegant fitted cozy knit dress", "sitting beside fireplace, relaxed seductive smile", "luxury living room, warm firelight"),
  V("gallery/spicy-06.jpg", "fictional adult woman 29, sharp sleek features, dark almond eyes, straight black hair in low bun, red lip accent", "sophisticated fitted skirt and elegant blouse", "standing confidently, holding a handbag", "downtown luxury business district"),
  V("gallery/spicy-07.jpg", "fictional adult woman 26, fresh-faced oval, brown doe eyes, straight nose, long brown hair in low ponytail", "chic fitted travel outfit with stylish backpack", "walking through airport terminal, looking at camera", "premium international airport"),
  V("gallery/spicy-08.jpg", "fictional adult woman 30, fair skin, heart face, blue eyes, wide smile, blonde waves with darker roots", "elegant fitted evening party dress, tasteful length", "standing beside rooftop railing", "luxury rooftop party, city lights"),
  V("gallery/spicy-09.jpg", "fictional adult woman 25, youthful adult features, round face, dark ponytail, minimal makeup, freckled nose", "stylish fitted hoodie and high-waisted jeans", "leaning casually against a mural wall", "trendy urban street"),
  V("kira-04.jpg", "Asian adult woman 27, fair porcelain skin, delicate jawline, dark almond eyes, straight small nose, long straight black hair", "elegant fitted pastel sweater and stylish skirt", "standing gracefully, direct eye contact", "Tokyo luxury shopping street, daytime"),
  V("lyra-create.jpg", "adult female creator 29, warm oval face, brown eyes, broad genuine smile, dimples, long styled chestnut hair", "stylish fitted satin blouse and elegant trousers", "sitting beside camera equipment, confident smile", "professional luxury home creator studio, ring light"),
  V("eromify_step_post_everywhere.jpg", "same fictional adult woman across all three panels, three-panel editorial photo collage: champagne satin bedroom outfit in luxury bedroom, fitted black evening dress in hotel lounge, premium athletic outfit in modern gym, consistent face, realistic proportions, professional Instagram fashion campaign", "see composition", "see composition", "see composition", "3:4"),
  V("sell-subscriptions.jpg", "beautiful adult female creator 28, heart-shaped face, amber eyes, full lips, honey-blonde balayage waves, holding smartphone", "elegant fitted champagne satin blouse", "sitting at creator desk, smiling confidently at camera", "premium creator studio, blurred subscription dashboard"),
  V("tile-canvas-desktop.jpg", "adult woman visible on large desktop monitor, elegant professional fashion styling, wide editorial promotional image", "elegant professional fashion", "displayed on monitor in creative studio", "modern creative editing studio, premium desk and monitor", "16:9"),
  V("tile-agent.jpg", "attractive adult female AI assistant 30, professional oval face, sharp brows, dark eyes in neat bun, warm confident smile", "sophisticated fitted professional outfit with headset", "looking toward camera, warm confident smile", "premium modern customer-support office"),
  V("tile-claude.jpg", "elegant adult female tech creator 27, soft round face, bright eyes, pastel-pink blush, shoulder-length rose-tinted hair", "sophisticated pastel-pink fashion outfit", "standing confidently", "futuristic pink creator lab"),
  V("tile-chatgpt.jpg", "adult female AI creator 29, intelligent angular face, glasses, dark eyes, sleek dark shoulder-length hair", "elegant fitted casual-professional outfit", "sitting beside laptop, looking toward camera", "premium modern workspace, natural daylight"),
  V("claude-fable-pink-banner.jpg", "two fictional adult female creators, both distinct and photorealistic, coordinated sophisticated pastel-pink outfits, laughing naturally together", "coordinated pastel-pink outfits", "laughing naturally together", "premium pink studio, wide cinematic composition", "16:9"),
  V("sfw/iris.jpg", "fictional adult woman 28, short brown bob with side sweep, wide green eyes, small nose, natural elegant makeup", "beautiful white fitted summer blouse and elegant skirt", "standing gracefully, looking toward camera", "flower field, soft golden sunlight"),
  V("sfw/skye.jpg", "fictional adult woman 26, long blonde braided hair, blue eyes, sun-freckled nose, fresh mountain glow", "stylish fitted denim shirt and elegant casual trousers", "standing beside mountain lake", "beautiful alpine mountain landscape"),
  V("sfw/ava.jpg", "fictional adult woman 27, long brown hair with soft waves, warm brown eyes, soft glamorous makeup, gentle smile", "elegant flowing white dress with flattering silhouette", "standing in meadow, gently touching hair", "sunny luxury countryside landscape"),
  V("sfw/noa.jpg", "fictional adult woman 29, olive-toned skin, dark curly voluminous hair, deep brown eyes, full lips", "elegant beige fitted cardigan and sophisticated neutral trousers", "sitting on coastal terrace, relaxed confident eye contact", "beautiful Mediterranean coastal town"),
  V("mk-saree-01.jpg", "fictional Indian adult woman 28, warm wheatish skin, oval face, dark brown almond eyes, straight nose, full lips, long black hair in soft waves with middle part, small bindi", "elegant emerald-green silk saree with gold border, modest full-coverage drape over shoulder, matching fitted blouse with elbow sleeves", "standing gracefully, one hand lightly holding saree pleats, direct captivating eye contact", "luxury hotel lobby, warm golden interiors, softly blurred chandeliers"),
  V("mk-saree-02.jpg", "fictional Indian adult woman 30, dusky brown skin, round soft face, deep-set dark eyes, broad warm smile, long braided black hair with jasmine flowers", "blush-pink chiffon saree with delicate silver threadwork, modest elegant drape, full-sleeve fitted blouse", "standing on festive evening terrace, slight turn, hand touching earring", "upscale rooftop at dusk, fairy lights and city glow, cinematic bokeh"),
  V("gallery/saree-03.jpg", "fictional Indian adult woman 26, fair wheatish skin, heart-shaped face, large expressive eyes, natural pink lips, sleek straight long black hair", "deep red Banarasi saree with gold zari work, traditional modest drape, full coverage", "walking confidently through luxury shopping arcade, looking toward camera", "modern premium mall with festive decor, bright daylight interiors"),
];

const readDotEnv = (path) => {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m || line.trim().startsWith("#")) continue;
    out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
};
const apiKey = () =>
  process.env.HIAPI_KEY ??
  readDotEnv(resolve(dirname(fileURLToPath(import.meta.url)), "..", ".env")).HIAPI_KEY ??
  "";

const api = async (key, path, init = {}) => {
  const r = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  const text = await r.text();
  const body = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
};

const main = async () => {
  const at = process.argv.indexOf("--only");
  const only = at === -1 ? undefined : process.argv[at + 1];
  const key = apiKey();
  if (!key) throw new Error("HIAPI_KEY missing");
  const jobs = only ? JOBS.filter((j) => j.file.includes(only)) : JOBS;
  console.log(`${jobs.length} jobs`);
  for (const [i, job] of jobs.entries()) {
    const base = job.file.replace(/\.[^.]+$/, "");
    const out = join(OUT_ROOT, `${base}.png`);
    const promptPath = join(OUT_ROOT, `${base}.prompt.txt`);
    const jsonPath = join(OUT_ROOT, `${base}.json`);
    if (existsSync(out) && existsSync(promptPath)) {
      console.log(`[${i + 1}/${jobs.length}] SKIP ${job.file}`);
      continue;
    }
    const prompt = `${job.subject}. ${job.outfit}. ${job.pose}. ${job.setting}. ${MASTER}. ${NEG}`;
    console.log(`[${i + 1}/${jobs.length}] ${job.file}`);
    const created = await api(key, "/v1/tasks", {
      method: "POST",
      body: JSON.stringify({ model: "gpt-image-2/text-to-image", input: { prompt, aspect_ratio: job.aspect } }),
    });
    const taskId = created?.data?.taskId;
    if (!taskId) throw new Error(`no taskId: ${JSON.stringify(created)}`);
    let done = null;
    const t0 = Date.now();
    while (Date.now() - t0 < 5 * 60_000) {
      await new Promise((r) => setTimeout(r, 3000));
      const t = await api(key, `/v1/tasks/${taskId}`);
      const st = t?.data?.status;
      if (st === "fail") throw new Error(`task fail ${taskId}: ${JSON.stringify(t?.data).slice(0, 300)}`);
      if (st === "success") { done = t.data; break; }
    }
    if (!done) throw new Error(`timeout ${taskId}`);
    const url = JSON.stringify(done).match(/https?:\/\/\S+\.(png|jpe?g|webp)(\?\S*)?/i)?.[0];
    if (!url) throw new Error(`no image url in ${JSON.stringify(done).slice(0, 400)}`);
    const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, bytes);
    writeFileSync(promptPath, prompt + "\n");
    writeFileSync(jsonPath, JSON.stringify({ model: "gpt-image-2/text-to-image", prompt, ...done }, null, 2));
    console.log(`  saved ${base}.png (${(bytes.length / 1024).toFixed(0)} KB)`);
  }
};

main().catch((e) => { console.error(e.message); process.exit(1); });
