import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { resource } from "./reconciliation";
import { currentAccount, deleteGoogleContact } from "./google";
import type { Row } from "./data";

export function DeleteContact({
  person,
  remove,
}: {
  person: Row;
  remove: () => Promise<boolean | undefined>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [both, choose] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [deleted, mark] = useState(false);
  const linked = !!resource(person) && !person.missing,
    account = currentAccount();
  async function confirmDelete() {
    if (busy) return;
    wait(true);
    fail("");
    let remote = deleted;
    try {
      if (both && !remote) {
        await deleteGoogleContact(person);
        remote = true;
        mark(true);
      }
      if (!(await remove()))
        fail(
          (remote ? "Deleted from Google. " : "") +
            "Could not save the local change. Try again.",
        );
    } catch (e) {
      fail(
        (e instanceof Error
          ? e.message
          : "Could not confirm Google deletion.") +
          " The local contact was kept.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="danger"
        onClick={() => {
          choose(false);
          fail("");
          ref.current?.showModal();
        }}
      >
        <Trash2 />
        Delete contact
      </button>
      <dialog
        ref={ref}
        className="deleteBox"
        aria-labelledby="deleteTitle"
        onKeyDown={(e) => e.stopPropagation()}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="deleteTitle">Delete {person.name}?</h2>
        <p>
          This removes the contact and its history from view on all devices
          syncing this vault.
        </p>
        {linked &&
          !deleted &&
          (account ? (
            <label>
              <input
                type="checkbox"
                checked={both}
                disabled={busy}
                onChange={(e) => choose(e.target.checked)}
              />
              <span>
                Also delete from Google Contacts
                <small>
                  {person.google_name || person.name} · {account.email}
                </small>
              </span>
            </label>
          ) : (
            <p>
              Sign in through Settings to delete the linked Google contact too.
            </p>
          ))}
        {linked && !deleted && (
          <p>
            {both
              ? "This also removes the Google contact on devices using that account."
              : "The Google contact will be kept."}
          </p>
        )}
        {error && (
          <p role="alert" className="danger">
            {error}
          </p>
        )}
        <footer>
          <button
            type="button"
            disabled={busy}
            onClick={() => ref.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !!(both && !account && !deleted)}
            onClick={confirmDelete}
          >
            {busy
              ? "Deleting…"
              : both && !deleted
                ? "Delete from both"
                : linked && !deleted
                  ? "Delete from Power Contacts only"
                  : "Delete contact"}
          </button>
        </footer>
      </dialog>
    </>
  );
}
