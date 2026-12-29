import { useId, useState, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import type { Row } from "./data";
import "./picker.css";

type Option = { value: string; label: string; detail?: string };
type Props = {
  label: string;
  options: (string | Option)[];
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  search?: boolean;
  custom?: boolean;
  disabled?: boolean;
  placeholder?: string;
};
const normalize = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export function contacts(people: Row[], direct?: Map<string, string>) {
  const options = people.map((p) => ({
    value: p.id,
    label: p.name,
    detail: [direct?.get(p.id), p.company, p.email || p.phone]
      .filter(Boolean)
      .join(" · "),
  }));
  return direct
    ? options.sort(
        (a, b) => Number(direct.has(b.value)) - Number(direct.has(a.value)),
      )
    : options;
}
export function Picker({
  label,
  options,
  name,
  value,
  defaultValue,
  onChange,
  search,
  custom,
  disabled,
  placeholder,
}: Props) {
  const id = useId(),
    selecting = useRef(false),
    input = useRef<HTMLInputElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const [local, set] = useState(defaultValue ?? ""),
    [open, show] = useState(false),
    [query, type] = useState(""),
    [limit, more] = useState(60),
    [index, highlight] = useState(-1);
  const items = options.map((o) =>
    typeof o === "string" ? { label: o, value: o, detail: "" } : o,
  );
  const chosen = value ?? local;
  const current = items.find((o) => o.value === chosen);
  const term = normalize(query);
  const terms = term.split(/\s+/);
  const matches = !open
    ? []
    : !term
      ? items
      : items.filter((o) => {
          const text = normalize(o.label + " " + (o.detail || ""));
          return terms.every((t) => text.includes(t));
        });
  if (custom && term && open) {
    const exact = matches.findIndex((o) => normalize(o.label) === term);
    if (exact < 0)
      matches.unshift({
        label: query.trim(),
        value: query.trim(),
        detail: "Use custom label",
      });
    else if (exact > 0) matches.unshift(...matches.splice(exact, 1));
  }
  const active = matches[index];
  function select(o: Option) {
    selecting.current = true;
    input.current?.blur();
    selecting.current = false;
    set(o.value);
    onChange?.(o.value);
    show(false);
    type("");
  }
  useLayoutEffect(() => {
    if (!open) return;
    const field = input.current!,
      list = menu.current!,
      viewport = window.visualViewport;
    function position() {
      const rect = field.getBoundingClientRect();
      const top = viewport?.offsetTop || 0,
        bottom = top + (viewport?.height || innerHeight);
      const width = Math.min(
        Math.max(rect.width, search ? 265 : 165),
        innerWidth - 20,
      );
      const above = rect.top - top - 8,
        below = bottom - rect.bottom - 8;
      const up = below < 190 && above > below;
      list.style.width = width + "px";
      list.style.left =
        Math.max(10, Math.min(rect.left, innerWidth - width - 10)) + "px";
      list.style.maxHeight =
        Math.max(50, Math.min(290, up ? above : below)) + "px";
      list.style.top =
        (up ? rect.top - 4 - list.offsetHeight : rect.bottom + 4) + "px";
    }
    position();
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [open, search, matches.length]);
  useLayoutEffect(() => {
    if (open && index >= 0)
      menu.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, open]);
  return (
    <span className="picker">
      {name && <input type="hidden" name={name} value={chosen} />}
      <input
        ref={input}
        role="combobox"
        aria-label={label}
        aria-autocomplete={search ? "list" : "none"}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={active ? id + "-" + index : undefined}
        disabled={disabled}
        autoComplete="off"
        readOnly={!search}
        value={
          open && search ? query : (current?.label ?? (custom ? chosen : ""))
        }
        placeholder={
          open && search ? placeholder || "Type to search…" : placeholder
        }
        onFocus={() => {
          more(60);
          highlight(-1);
          show(true);
        }}
        onClick={() => show(true)}
        onBlur={() => {
          if (!selecting.current && custom && query.trim() && open) {
            const v =
              items.find((o) => normalize(o.label) === normalize(query))
                ?.value ?? query.trim();
            set(v);
            onChange?.(v);
          }
          show(false);
          type("");
        }}
        onChange={(e) => {
          more(60);
          if (menu.current) menu.current.scrollTop = 0;
          type(e.target.value);
          highlight(0);
          show(true);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            e.preventDefault();
            selecting.current = true;
            input.current?.blur();
            selecting.current = false;
            show(false);
            type("");
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show(true);
            highlight(
              e.key === "ArrowDown"
                ? Math.min(matches.length - 1, index + 1)
                : index <= 0
                  ? matches.length - 1
                  : index - 1,
            );
          }
          if (e.key === "Enter" && open) {
            e.preventDefault();
            if (active) select(active);
            else if (matches.length === 1) select(matches[0]);
          }
        }}
      />
      <ChevronDown />
      {open &&
        createPortal(
          <div
            className="pickerMenu"
            ref={menu}
            onScroll={(e) => {
              const el = e.currentTarget;
              if (
                el.scrollTop + el.clientHeight >= el.scrollHeight - 60 &&
                limit < matches.length
              )
                more(limit + 60);
            }}
            id={id}
            role="listbox"
            aria-label={label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            {matches.slice(0, Math.max(limit, index + 1)).map((o, i) => (
              <div
                key={o.value}
                id={id + "-" + i}
                role="option"
                aria-selected={o.value === chosen}
                className={index === i ? "highlight" : ""}
                onClick={() => select(o)}
              >
                <span>
                  {o.label}
                  {o.detail && <small>{o.detail}</small>}
                </span>
                {chosen === o.value && <Check />}
              </div>
            ))}
            {!matches.length && <div>No matches</div>}
          </div>,
          document.body,
        )}
    </span>
  );
}
