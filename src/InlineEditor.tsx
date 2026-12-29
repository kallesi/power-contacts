import { useLayoutEffect, useRef, type ReactNode } from "react";

export function InlineEditor({
  commit,
  children,
}: {
  commit: () => Promise<void>;
  children: ReactNode;
}) {
  const editor = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Capture before navigation can unmount the edited contact. A click also
    // covers a completed tap without treating a touch scroll as a save.
    function outside(e: MouseEvent) {
      if (editor.current && !e.composedPath().includes(editor.current))
        void commit();
    }
    document.addEventListener("click", outside, true);
    return () => document.removeEventListener("click", outside, true);
  }, [commit]);
  return (
    <div ref={editor} className="nameEditor">
      {children}
    </div>
  );
}
