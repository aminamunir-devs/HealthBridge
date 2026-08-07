/**
 * The one message banner used across the app.
 *
 * There were three different error styles before this — some used a left
 * border, some a full border, and the colours drifted between red and rose.
 * Everything routes through here now.
 */
const STYLES = {
  error: "bg-rose-50 border-rose-200 text-rose-700",
  success: "bg-emerald-50 border-emerald-200 text-emerald-700",
  info: "bg-blue-50 border-blue-200 text-blue-700",
  warning: "bg-amber-50 border-amber-200 text-amber-700",
};

export default function Alert({ type = "error", children, onRetry }) {
  if (!children) return null;

  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-lg border p-4 text-sm ${
        STYLES[type] || STYLES.error
      }`}
      role={type === "error" ? "alert" : "status"}
    >
      <span>{children}</span>

      {onRetry && (
        <button
          onClick={onRetry}
          className="shrink-0 text-xs font-semibold underline hover:no-underline cursor-pointer"
        >
          Try again
        </button>
      )}
    </div>
  );
}
