import { InlineEditor } from "./InlineEditor";
import { useState, useRef } from "react";
import { Check, Copy, Pencil, X, type LucideIcon } from "lucide-react";

export function DetailField({
  icon: Icon,
  notice,
  label,
  value = "",
  type = "text",
  save,
  busy,
  tell,
}: {
  icon: LucideIcon;
  notice?: React.ReactNode;
  label: string;
  value?: string;
  type?: string;
  save: (value: string) => Promise<boolean | undefined>;
  busy: boolean;
  tell: (s: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  async function commit() {
    if (draft === null || busy || !input.current?.reportValidity()) return;
    const next = draft.trim();
    if (next === value || (await save(next))) setDraft(null);
  }
  return (
    <div className="info">
      <Icon />
      <div>
        <small>{label}</small>
        {draft === null ? (
          <button
            className="detailValue"
            title={"Edit " + label}
            onClick={() => setDraft(value)}
          >
            <span>{value || "Add " + label.toLowerCase()}</span>
            <Pencil />
          </button>
        ) : (
          <InlineEditor commit={commit}>
            <input
              ref={input}
              aria-label={label}
              type={type}
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setDraft(null);
                }
                if (e.key === "Enter") void commit();
              }}
            />
            <button
              className="primary"
              disabled={busy}
              title={"Save " + label}
              onClick={commit}
            >
              <Check />
            </button>
            <button
              disabled={busy}
              title={"Cancel " + label}
              onClick={() => setDraft(null)}
            >
              <X />
            </button>
          </InlineEditor>
        )}
        {notice}
      </div>
      {draft === null && value && (
        <button
          title={"Copy " + label}
          onClick={() =>
            navigator.clipboard.writeText(value).then(
              () => tell("Copied"),
              () => tell("Clipboard unavailable"),
            )
          }
        >
          <Copy />
        </button>
      )}
    </div>
  );
}
