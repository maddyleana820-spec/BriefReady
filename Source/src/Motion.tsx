import { useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";

const root = document.documentElement;
const device = matchMedia("(prefers-reduced-motion: reduce)");
function watch(tell: () => void) {
  const eye = new MutationObserver(tell);
  eye.observe(root, { attributeFilter: ["data-still"] });
  device.addEventListener("change", tell);
  return () => {
    eye.disconnect();
    device.removeEventListener("change", tell);
  };
}

/** One tap stops the 3D, mouse and page animations. In the top bar and the menu. */
export function MotionButton({ label }: { label?: boolean }) {
  const chosen = useSyncExternalStore(watch, () =>
      root.hasAttribute("data-still"),
    ),
    forced = useSyncExternalStore(watch, () => device.matches),
    still = chosen || forced;
  return (
    <button
      type="button"
      className="motion-btn"
      aria-label="Reduce motion"
      aria-pressed={still}
      disabled={forced}
      title={
        forced
          ? "Your device already reduces motion"
          : still
            ? "Turn animations on"
            : "Reduce motion"
      }
      onClick={() => {
        root.toggleAttribute("data-still", !still);
        try {
          localStorage.setItem("briefready.reduceMotion", String(!still));
        } catch {}
      }}
    >
      {still ? <Play /> : <Pause />}
      {label && <span>{still ? "Motion is off" : "Reduce motion"}</span>}
    </button>
  );
}
