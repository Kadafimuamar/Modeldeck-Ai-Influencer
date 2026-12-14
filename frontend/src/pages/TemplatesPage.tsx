import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, type CharacterTemplate } from "../lib/api";
import { useAuth } from "../lib/auth";
import { toast } from "../components/Toast";

/**
 * Ready-made looks.
 *
 * Each tile opens a preview first — a large portrait with a Claim action —
 * so a look is never added to your characters by an accidental click.
 */
export const TemplatesPage = () => {
  const { refresh } = useAuth();
  const [templates, setTemplates] = useState<CharacterTemplate[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [claimed, setClaimed] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<CharacterTemplate | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const { templates: list } = await api.templates();
        setTemplates(list);
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Could not load the looks.",
        );
      }
    })();
  }, []);

  // Lightbox behaviour: Esc closes, background scroll locks, focus lands
  // on the dialog's close control when it opens.
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActive(null);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [active]);

  // Shuffled once per catalogue load and then stable, so typing in the
  // search box filters the same wall instead of re-dealing it.
  const order = useMemo(() => {
    const pool = [...templates];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    return pool;
  }, [templates]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return order;
    return order.filter(
      (template) =>
        template.label.toLowerCase().includes(needle) ||
        template.handle.includes(needle),
    );
  }, [order, query]);

  const claim = async (template: CharacterTemplate) => {
    setBusy(template.id);
    setError(null);
    try {
      await api.claimTemplate(template.id);
      setClaimed((previous) => new Set(previous).add(template.id));
      await refresh();
      toast(`${template.label} added to your characters`);
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Could not add that look.";
      setError(message);
      toast(message, "err");
    } finally {
      setBusy(null);
    }
  };

  const loading = templates.length === 0 && !error;

  return (
    <main className="page">
      <span className="eyebrow">Templates</span>
      <h1 style={{ marginTop: 12 }}>Ready-made looks</h1>
      <p className="muted">
        {templates.length} looks, ready to use. Open one to see it full-size,
        then add it to your characters — it becomes the reference image for
        every generation, across every model.
      </p>

      <div className="row" style={{ margin: "18px 0" }}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name"
          style={{ maxWidth: 280 }}
        />
        <span className="muted small">{filtered.length} shown</span>
      </div>

      {error && !active ? <p className="error">{error}</p> : null}

      {loading ? (
        <div className="template-grid" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, index) => (
            <div key={index} className="skel" style={{ aspectRatio: "3 / 4" }} />
          ))}
        </div>
      ) : (
        <div className="template-grid">
          {filtered.map((template) => (
            <button
              type="button"
              key={template.id}
              className="template"
              onClick={() => setActive(template)}
              aria-haspopup="dialog"
            >
              <img src={template.src} alt={template.label} loading="lazy" />
              <span className="template-name">
                {template.label}
                <small>@{template.handle}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 && !error ? (
        <p className="muted">No look matches that.</p>
      ) : null}

      {active ? (
        <div
          className="modal-backdrop"
          onClick={() => setActive(null)}
          role="presentation"
        >
          <div
            className="modal look-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${active.label} preview`}
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={active.src}
              alt={active.label}
              className="look-modal-img"
            />
            <div className="look-modal-body">
              <h2>{active.label}</h2>
              <p className="muted small">@{active.handle}</p>
              <p className="muted small">
                Claiming adds this look to your characters, ready to use as a
                reference image in the studio.
              </p>
              {error ? <p className="error">{error}</p> : null}
              <div className="row">
                {claimed.has(active.id) ? (
                  <Link to="/studio" className="primary button-like">
                    Use in Studio
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => void claim(active)}
                    disabled={busy === active.id}
                  >
                    {busy === active.id ? "Adding…" : "Claim this look"}
                  </button>
                )}
                <button
                  type="button"
                  className="outline"
                  onClick={() => setActive(null)}
                  ref={closeRef}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
};
