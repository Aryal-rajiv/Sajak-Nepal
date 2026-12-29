import { type ReactNode, useEffect, useId, useRef } from 'react';

/** Native modal dialog: focus trapping, Escape and inert background come from the browser. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg bg-card p-6 text-foreground backdrop:bg-primary/60"
    >
      <h2 id={titleId} className="mb-4 text-xl font-bold break-words">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
