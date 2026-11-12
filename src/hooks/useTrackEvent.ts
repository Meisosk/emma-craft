import { supabase } from "../lib/supabase";
import { getSessionId } from "../lib/session";

export function trackEvent(
  eventName: string,
  path: string,
  metadata?: Record<string, unknown>
) {
  setTimeout(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) return;
      const { error } = await supabase.from("events").insert({
        event_name: eventName,
        path,
        session_id: getSessionId(),
        metadata: metadata ?? null,
      });
      if (error) console.error("Failed to track event:", error);
    } catch (err) {
      console.error("Failed to track event:", err);
    }
  }, 0);
}

export function useTrackEvent() {
  return trackEvent;
}
