/**
 * Returns a human-readable relative time string ("2 hours ago", "just now", etc.)
 * Falls back to a short locale date for dates older than 7 days.
 */
export function relativeTime(dateStr: string | null | undefined): string {
  if (!dateStr) return "never";

  const ms = Date.now() - new Date(dateStr).getTime();
  if (ms < 0) return "just now";

  const sec = Math.floor(ms / 1000);
  if (sec < 60) return "just now";

  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;

  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hour${hr === 1 ? "" : "s"} ago`;

  const day = Math.floor(hr / 24);
  if (day < 7) return `${day} day${day === 1 ? "" : "s"} ago`;

  return new Date(dateStr).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
