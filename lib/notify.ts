/* Notifications for agenda reminders. On the Android app the phone schedules them itself (works with the app closed);
   in a browser they are shown while the page is open. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Native = {
  setReminders?: (json: string) => void;
  notificationsEnabled?: () => boolean;
  requestNotifications?: () => void;
  openNotificationSettings?: () => void;
};
export const nativeBridge = (): Native | undefined => (typeof window === "undefined" ? undefined : ((window as any).SotoNative as Native | undefined));
export const isApp = () => !!nativeBridge()?.setReminders;

export type NotifState = "app-on" | "app-off" | "on" | "off" | "blocked" | "unsupported";
export function notifState(): NotifState {
  const n = nativeBridge();
  if (n?.setReminders) return n.notificationsEnabled?.() ? "app-on" : "app-off";
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission === "granted" ? "on" : Notification.permission === "denied" ? "blocked" : "off";
}
export async function enableNotifications(): Promise<NotifState> {
  const n = nativeBridge();
  if (n?.setReminders) { n.requestNotifications?.(); return notifState(); }
  if (typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission();
  return notifState();
}
export function showWebNotification(title: string, body: string, tag: string) {
  try {
    if (!isApp() && typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(title, { body, tag });
  } catch {}
}
