/**
 * The one loading indicator used across the app.
 *
 * Before this, every page invented its own: some had a spinning circle,
 * others just printed "Loading..." or even "...". One component means one
 * look everywhere, and changing it changes it everywhere.
 */
export default function Spinner({ label = "Loading...", size = "md" }) {
  const circleSize = size === "sm" ? "h-4 w-4" : "h-6 w-6";
  const padding = size === "sm" ? "py-4" : "py-12";

  return (
    <div className={`flex items-center justify-center gap-3 ${padding}`}>
      <div
        className={`${circleSize} animate-spin rounded-full border-2 border-gray-200 border-t-blue-600`}
      />
      {label && <span className="text-sm font-medium text-gray-500">{label}</span>}
    </div>
  );
}
