import { useEffect, useState } from "react";

interface ToastItem {
  id: number;
  kind: "ok" | "err";
  text: string;
}

type Listener = (items: ToastItem[]) => void;

const listeners = new Set<Listener>();
let items: ToastItem[] = [];
let nextId = 1;

const emit = (): void => {
  for (const listener of listeners) listener([...items]);
};

/**
 * One-line feedback for an action. Auto-dismisses; errors stay a beat
 * longer. Use for confirmations, not for content that must persist.
 */
export const toast = (text: string, kind: ToastItem["kind"] = "ok"): void => {
  const id = nextId++;
  items = [...items, { id, kind, text }];
  emit();
  window.setTimeout(
    () => {
      items = items.filter((entry) => entry.id !== id);
      emit();
    },
    kind === "err" ? 6000 : 4000,
  );
};

export const Toasts = () => {
  const [list, setList] = useState<ToastItem[]>(items);

  useEffect(() => {
    const listener: Listener = (next) => setList(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (list.length === 0) return null;

  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((entry) => (
        <div key={entry.id} className={`toast ${entry.kind}`}>
          {entry.text}
        </div>
      ))}
    </div>
  );
};
