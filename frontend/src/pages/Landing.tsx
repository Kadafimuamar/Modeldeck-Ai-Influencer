import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { ARC_IMAGE_HOST, ARC_LOOKS, CAST_WALL, PRODUCT } from "../config";
import { FeatureCarousel } from "../components/FeatureCarousel";
import { GitHubIcon } from "../components/GitHubIcon";

/**
 * The landing hero.
 *
 * A coverflow dock: the focused card sits centred, full size, with a glow
 * ring and a Selected badge; neighbours step away, shrink, tilt toward the
 * centre and dim. Clicking a neighbour focuses it.
 */
const DOCK_SPACING = 196;
const DOCK_VISIBLE = 3;

const dockPlace = (index: number, current: number) => {
  const count = ARC_LOOKS.length;
  let offset = index - current;
  if (offset > count / 2) offset -= count;
  if (offset < -count / 2) offset += count;
  const away = Math.abs(offset);
  const dir = offset === 0 ? 0 : offset / away;
  return {
    x: offset * DOCK_SPACING,
    scale: Math.max(0.52, 1 - 0.15 * away),
    tilt: dir * -14 * Math.min(away, 2),
    dim: Math.min(0.62, away * 0.26),
    offset,
    visible: away <= DOCK_VISIBLE,
    z: 100 - away,
  };
};



const STEPS = [
  {
    n: "01",
    title: "Pick a character",
    line: "Claim a ready-made look, or bring your own face.",
  },
  {
    n: "02",
    title: "Describe the shot",
    line: "Name them with @ in the prompt to keep the face locked.",
  },
  {
    n: "03",
    title: "Generate",
    line: "Image, video and upscale, behind one prompt bar.",
  },
];

const MODEL_COUNT = 68;

interface PlanModel {
  name: string;
  tags: string[];
}

interface Plan {
  title: string;
  line: string;
  included: Array<{ label: string; on: boolean }>;
  models: PlanModel[];
  more: number;
}

const PLANS: Plan[] = [
  {
    title: "Image",
    line: "31 models across text-to-image and edits.",
    included: [
      { label: "Text to image", on: true },
      { label: "Image to image", on: true },
      { label: "Face-lock references", on: true },
      { label: "NSFW tier", on: true },
      { label: "4K output", on: true },
    ],
    models: [
      { name: "Flux 2 Max", tags: ["4K"] },
      { name: "Nano Banana Pro", tags: ["4K"] },
      { name: "GPT Image 2", tags: ["4K"] },
      { name: "Seedream 4.5", tags: ["4K"] },
      { name: "Z-Image Turbo", tags: ["4K"] },
      { name: "Soul 2.0", tags: ["4K"] },
      { name: "Seedream 5.0 Pro Spicy", tags: ["4K", "SPICY"] },
      { name: "Z-Image Spicy", tags: ["4K", "SPICY"] },
    ],
    more: 23,
  },
  {
    title: "Video",
    line: "32 models across text, image and edits.",
    included: [
      { label: "Text to video", on: true },
      { label: "Image to video", on: true },
      { label: "Motion control", on: true },
      { label: "NSFW tier", on: true },
      { label: "4K output", on: true },
    ],
    models: [
      { name: "Veo 3.1", tags: [] },
      { name: "Sora 2 Pro", tags: [] },
      { name: "Kling 3.0", tags: [] },
      { name: "Seedance 2.5", tags: [] },
      { name: "MiniMax H3", tags: ["4K"] },
      { name: "Wan 2.7", tags: [] },
      { name: "Wan 3.0 Pro Spicy", tags: ["SPICY"] },
      { name: "Seedance 2.5 Spicy", tags: ["SPICY"] },
    ],
    more: 24,
  },
  {
    title: "Upscale",
    line: "Topaz, SeedVR and understanding.",
    included: [
      { label: "Image upscale", on: true },
      { label: "Video upscale", on: true },
      { label: "Image understanding", on: true },
      { label: "NSFW tier", on: false },
      { label: "4K output", on: true },
    ],
    models: [
      { name: "Topaz Image", tags: ["4K"] },
      { name: "Topaz Video", tags: [] },
      { name: "SeedVR Video", tags: [] },
      { name: "Bagel", tags: [] },
    ],
    more: 0,
  },
  {
    title: "Platform",
    line: "The studio around the models.",
    included: [
      { label: "Workflow canvas", on: true },
      { label: "Characters & kits", on: true },
      { label: "AI agent", on: true },
      { label: "Claude MCP", on: true },
      { label: "44 ready-made looks", on: true },
    ],
    models: [
      { name: "Canvas boards", tags: [] },
      { name: "Identity kits", tags: [] },
      { name: "Plan → approve → run", tags: [] },
      { name: "MCP + CLI", tags: [] },
    ],
    more: 0,
  },
];

const FAQ = [
  {
    q: "How much does a generation cost?",
    a: "What the model provider charges. There is no subscription and no credit pack in between — the price you see is the provider's price.",
  },
  {
    q: "Can I use one character across models?",
    a: "Yes. A character is one reference image. Any model that takes a reference image will use it, and naming @character in a prompt attaches it automatically.",
  },
  {
    q: "What models are available?",
    a: "Image, video, upscale and image-understanding models from fal.ai and OpenAI — see the Models tab for every model and its price.",
  },
  {
    q: "Can an assistant drive it?",
    a: "Yes. There is an MCP endpoint, so Claude, Cursor or any MCP client can list models, start a generation and check the result.",
  },
];

export const Landing = () => {
  const { signIn } = useAuth();
  const [current, setCurrent] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };

  const step = (delta: number) =>
    setCurrent(
      (value) => (value + delta + ARC_LOOKS.length) % ARC_LOOKS.length,
    );

  return (
    <div className="landing">
      <header className="landing-top">
        <span className="brand">
          <img src="/brand-mark.png" alt="" className="brand-lockup" />
          {PRODUCT.name}
        </span>
        <div className="row">
          <GitHubIcon />
          <Link to="/signin" className="muted small">
            Sign in
          </Link>
          <Link to="/register" className="primary button-like">
            Create account
          </Link>
        </div>
      </header>

      {/* ── Coverflow dock hero ──────────────────────────────────────────── */}
      <main className="hero dot-grid">
        <div className="dock">
          {ARC_LOOKS.map((look, index) => {
            const place = dockPlace(index, current);
            const focused = place.offset === 0;
            return (
              <div
                key={look.file}
                className={`dock-card${focused ? " focused" : ""}`}
                style={{
                  transform: `translateX(${place.x}px) scale(${place.scale}) perspective(1100px) rotateY(${place.tilt}deg)`,
                  zIndex: place.z,
                  visibility: place.visible ? "visible" : "hidden",
                }}
                onClick={focused ? undefined : () => setCurrent(index)}
                role={focused ? undefined : "button"}
                aria-label={focused ? undefined : `Show ${look.name}`}
              >
                <img
                  src={`${ARC_IMAGE_HOST}/${look.file}.jpg`}
                  alt={look.name}
                  decoding="async"
                  fetchPriority={index === current ? "high" : "auto"}
                  draggable={false}
                />
                <span
                  className="dock-dim"
                  style={{ opacity: place.dim }}
                />
                {focused ? (
                  <span className="dock-badge">Selected ✓</span>
                ) : null}
                <span className="dock-name">{look.name}</span>
              </div>
            );
          })}
        </div>

        <div className="row dock-controls" style={{ justifyContent: "center" }}>
          <button
            type="button"
            className="dock-arrow"
            onClick={() => step(-1)}
            aria-label="Previous look"
          >
            ‹
          </button>
          {ARC_LOOKS.map((look, index) => (
            <button
              key={look.file}
              type="button"
              className="arc-dot"
              aria-label={`Show ${look.name}`}
              onClick={() => setCurrent(index)}
            >
              <span className={index === current ? "on" : undefined} />
            </button>
          ))}
          <button
            type="button"
            className="dock-arrow"
            onClick={() => step(1)}
            aria-label="Next look"
          >
            ›
          </button>
        </div>

        <span className="eyebrow" style={{ marginTop: 18 }}>
          AI Studio
        </span>
        <h1 style={{ marginTop: 14 }}>
          One studio. <span className="grad-text">Every model.</span>
        </h1>
        <p className="lead">{PRODUCT.tagline}</p>

        <div className="hero-cta">
          <Link to="/register" className="primary button-like">
            Start creating
          </Link>
          <Link to="/templates" className="outline button-like">
            Browse looks
          </Link>
        </div>

        <ul className="hero-points">
          <li>Image, video and upscale behind one prompt</li>
          <li>Save a character, reuse them everywhere</li>
          <li>Pay the model provider, nothing else</li>
          <li>Drive it from Claude or Cursor over MCP</li>
        </ul>

        <form className="hero-signin" onSubmit={submit}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button type="submit" className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          {error ? <p className="error">{error}</p> : null}
        </form>

        <p className="muted small" style={{ marginTop: 18 }}>
          No account? <Link to="/register">Create one</Link>
        </p>
      </main>

      {/* ── Featured ─────────────────────────────────────────────────── */}
      <FeatureCarousel />

      {/* ── Cast wall ────────────────────────────────────────────────── */}
      <section className="sec cast-sec">
        <div className="wrap" style={{ textAlign: "center" }}>
          <span className="eyebrow">Ready-made looks</span>
          <h2 style={{ marginTop: 14 }}>
            Meet the <span className="grad-text">cast.</span>
          </h2>
          <p className="lead" style={{ margin: "0 auto" }}>
            Forty-four original faces, each claimable in one click and reusable
            across every model.
          </p>
        </div>
        <div className="cast-marquee" aria-hidden="true">
          <div className="cast-track">
            {[...CAST_WALL, ...CAST_WALL].map((handle, index) => (
              <span key={`${handle}-${index}`} className="cast-card">
                <img
                  src={`/assets/influencers/${handle}.jpg`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
                <span className="cast-name">
                  {handle.charAt(0).toUpperCase() + handle.slice(1)}
                </span>
              </span>
            ))}
          </div>
        </div>
        <div className="hero-cta" style={{ justifyContent: "center" }}>
          <Link to="/templates" className="primary button-like">
            Browse all 44 looks
          </Link>
        </div>
      </section>

      {/* ── MCP ──────────────────────────────────────────────────────── */}
      <section className="sec">
        <div className="wrap">
          <span className="eyebrow">MCP & CLI</span>
          <h2 style={{ marginTop: 14 }}>
            Make videos without opening <span className="grad-text">ModelDeck.</span>
          </h2>
          <p className="lead">
            ModelDeck speaks the Model Context Protocol. Point Claude, Cursor or
            any MCP client at it and ask for stills and clips from the chat you
            already use.
          </p>
          <div className="hero-cta" style={{ justifyContent: "flex-start" }}>
            <Link to="/mcp" className="primary button-like">
              Set it up
            </Link>
            <Link to="/courses" className="outline button-like">
              Read the guide
            </Link>
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section className="sec">
        <div className="wrap">
          <div style={{ textAlign: "center" }}>
            <span className="eyebrow">How it works</span>
            <h2 style={{ marginTop: 14 }}>
              From idea to <span className="grad-text">clip.</span>
            </h2>
          </div>
          <div className="steps">
            {STEPS.map((stepItem) => (
              <div key={stepItem.n} className="step">
                <span className="step-n">{stepItem.n}</span>
                <h3>{stepItem.title}</h3>
                <p className="muted">{stepItem.line}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Availability ─────────────────────────────────────────────── */}
      <section className="sec">
        <div className="wrap" style={{ textAlign: "center" }}>
          <span className="eyebrow">Availability</span>
          <h2 style={{ marginTop: 14 }}>
            Everything included. <span className="grad-text">Pay per use.</span>
          </h2>
          <p className="lead" style={{ margin: "0 auto" }}>
            No tiers, no locked models. All {MODEL_COUNT} models run on this
            host — 4K where the provider offers it, and the spicy tier behind
            the age gate.
          </p>
        </div>
        <div className="wrap">
          <div className="plans">
            {PLANS.map((plan) => (
              <div key={plan.title} className="plan">
                <h3>{plan.title}</h3>
                <p className="muted small">{plan.line}</p>
                <p className="plan-head">Included</p>
                <ul className="plan-list">
                  {plan.included.map((item) => (
                    <li key={item.label} className={item.on ? undefined : "off"}>
                      <span aria-hidden="true">{item.on ? "✓" : "✕"}</span>
                      {item.label}
                    </li>
                  ))}
                </ul>
                <p className="plan-head">Unlimited access</p>
                <ul className="plan-list models">
                  {plan.models.map((model) => (
                    <li key={model.name}>
                      <span aria-hidden="true" className="tick">✓</span>
                      {model.name}
                      {model.tags.map((tag) => (
                        <span
                          key={tag}
                          className={tag === "SPICY" ? "badge spicy" : "tag"}
                        >
                          {tag}
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
                <Link to="/models" className="muted small">
                  +{plan.more} more in the catalogue →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Tools ────────────────────────────────────────────────────── */}
      <section className="sec">
        <div className="wrap">
          <div style={{ textAlign: "center" }}>
            <span className="eyebrow">Everything in one place</span>
            <h2 style={{ marginTop: 14 }}>
              One studio. <span className="grad-text">Every tool.</span>
            </h2>
          </div>
          <div className="tool-grid">
            {[
              { to: "/studio", title: "Image", line: "Text to image and image to image." },
              { to: "/video", title: "Video", line: "Still to video, with audio." },
              { to: "/upscale", title: "Upscale", line: "Topaz and SeedVR for stills and clips." },
              { to: "/characters", title: "Influencers", line: "Your cast, reusable everywhere." },
              { to: "/templates", title: "Marketplace", line: "Ready-made looks to claim." },
              { to: "/canvas", title: "Canvas", line: "Chain nodes on one board." },
              { to: "/agent", title: "Agent", line: "Ask for stills and clips in chat." },
              { to: "/mcp", title: "MCP & CLI", line: "Drive it from any assistant." },
            ].map((tool) => (
              <Link key={tool.to} to={tool.to} className="tool">
                <h3>{tool.title}</h3>
                <p className="muted small">{tool.line}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ──────────────────────────────────────────────────── */}
      <section className="sec pricing">
        <div className="wrap" style={{ textAlign: "center" }}>
          <span className="eyebrow">Pricing</span>
          <h2 style={{ marginTop: 14 }}>
            Pay for the model. <span className="grad-text">Nothing else.</span>
          </h2>
          <p className="lead" style={{ margin: "0 auto" }}>
            No subscription, no credit pack, no markup on the provider's
            price. Every model in the catalogue shows what it costs.
          </p>
          <div className="hero-cta" style={{ justifyContent: "center" }}>
            <Link to="/models" className="primary button-like">
              See every model's price
            </Link>
            <Link to="/register" className="outline button-like">
              Create an account
            </Link>
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────── */}
      <section className="sec">
        <div className="wrap" style={{ maxWidth: 760 }}>
          <div style={{ textAlign: "center" }}>
            <span className="eyebrow">Questions</span>
            <h2 style={{ marginTop: 14 }}>Things people ask</h2>
          </div>
          <div className="faq">
            {FAQ.map((item, index) => (
              <div key={item.q} className="faq-item">
                <button
                  type="button"
                  className="faq-q"
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                >
                  {item.q}
                  <span>{openFaq === index ? "−" : "+"}</span>
                </button>
                {openFaq === index ? (
                  <p className="muted faq-a">{item.a}</p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="landing-foot">
        <span className="brand">
          <img src="/brand-mark.png" alt="" className="brand-lockup" />
          {PRODUCT.name}
        </span>
        <div className="row">
          <Link to="/terms" className="muted small">
            Terms
          </Link>
          <Link to="/privacy" className="muted small">
            Privacy
          </Link>
          <Link to="/mcp" className="muted small">
            MCP
          </Link>
          <a
            href="https://github.com/patilakshay111/Modeldeck-Ai-Influencer/graphs/contributors"
            target="_blank"
            rel="noreferrer"
            className="muted small"
          >
            Contributors
          </a>
        </div>
      </footer>
    </div>
  );
};
