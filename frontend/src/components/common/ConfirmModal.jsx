import { useEffect } from "react";
import { AlertTriangleIcon, XIcon } from "lucide-react";

function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  isPending = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isPending) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isPending, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="modal modal-open"
    >
      <div className="modal-box max-w-md border border-base-300 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
                variant === "danger"
                  ? "bg-error/15 text-error border border-error/30"
                  : "bg-warning/15 text-warning border border-warning/30"
              }`}
            >
              <AlertTriangleIcon className="size-5" />
            </div>
            <h2 id="confirm-modal-title" className="text-lg font-bold text-base-content">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            aria-label="Close dialog"
            className="btn btn-ghost btn-sm btn-circle"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <p className="text-sm text-base-content/75 leading-relaxed">{description}</p>

        <div className="modal-action mt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="btn btn-ghost btn-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className={`btn btn-sm ${variant === "danger" ? "btn-error" : "btn-primary"}`}
          >
            {isPending ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>

      <div
        className="modal-backdrop bg-black/60 backdrop-blur-xs"
        onClick={() => {
          if (!isPending) onCancel();
        }}
      />
    </div>
  );
}

export default ConfirmModal;
