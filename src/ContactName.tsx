import { InlineEditor } from "./InlineEditor";
import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";

export function ContactName({
  name,
  save,
  busy,
}: {
  name: string;
  save: (value: string) => Promise<boolean | undefined>;
  busy: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null)
    return (
      <h1>
        <button
          className="nameButton"
          title="Edit name"
          onClick={() => setDraft(name)}
        >
          {name}
          <Pencil />
        </button>
      </h1>
    );
  async function commit() {
    const value = draft?.trim();
    if (!value || busy) return;
    if (value === name || (await save(value))) setDraft(null);
  }
  return (
    <InlineEditor commit={commit}>
      <input
        aria-label="Contact name"
        autoComplete="off"
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            e.stopPropagation();
            setDraft(null);
          }
          if (e.key === "Enter") {
            e.preventDefault();
            void commit();
          }
        }}
      />
      <button
        title="Save name"
        className="primary"
        disabled={busy || !draft.trim()}
        onClick={commit}
      >
        <Check />
      </button>
      <button
        title="Cancel rename"
        disabled={busy}
        onClick={() => setDraft(null)}
      >
        <X />
      </button>
    </InlineEditor>
  );
}
