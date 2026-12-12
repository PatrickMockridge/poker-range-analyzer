/**
 * Polite live region for action and phase announcements.
 *
 * Design: visually hidden; the app updates `message` after a committed action.
 *
 * @spec U-OUTPUT, L-AID
 * @control app.live-region
 */
export function LiveRegion({ message }: { message: string }) {
  return (
    <div
      className="visually-hidden"
      role="status"
      aria-live="polite"
      data-output-id="app.live-region"
    >
      {message}
    </div>
  );
}
