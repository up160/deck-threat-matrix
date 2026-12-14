/**
 * Save, restore, profile and error notices, shown at the top of the page and
 * kept in view while scrolling so phone players see them wherever they are.
 * The live regions are always rendered so screen readers announce changes.
 */
export function Notices({
  error,
  message,
  action,
  onDismiss,
}: {
  error: string;
  message: string;
  /** Optional button on the message, e.g. Undo after a delete or swap. */
  action?: { label: string; run: () => void };
  onDismiss: () => void;
}) {
  return (
    <div className="notices">
      <div role="alert">
        {error && (
          <div className="error">
            {error}{" "}
            <button className="text-button" onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        )}
      </div>
      <div role="status">
        {message && (
          <div className="notice">
            {message}{" "}
            {action && (
              <button className="secondary" onClick={action.run}>
                {action.label}
              </button>
            )}{" "}
            <button className="text-button" onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
