/**
 * Save, restore, profile and error notices, shown at the top of the page and
 * kept in view while scrolling so phone players see them wherever they are.
 * The live regions are always rendered so screen readers announce changes.
 */
export function Notices({
  error,
  message,
  onDismiss,
}: {
  error: string;
  message: string;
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
            <button className="text-button" onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
