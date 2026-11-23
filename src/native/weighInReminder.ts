import { Capacitor } from '@capacitor/core';
import { LocalNotifications, Weekday } from '@capacitor/local-notifications';

/**
 * The app's only notifications: a weigh-in on Sunday and Wednesday, so the
 * four weeks of the measured expenditure hold enough weigh-ins. The Sunday
 * one keeps id 1, the reminder's id before Wednesday was added.
 */
const REMINDERS = [
  { id: 1, weekday: Weekday.Sunday },
  { id: 2, weekday: Weekday.Wednesday },
];

/** Whether the weigh-in reminder is scheduled on this phone. */
export async function isReminderOn() {
  if (!Capacitor.isNativePlatform()) return false;
  const { notifications } = await LocalNotifications.getPending();
  return notifications.some((notification) =>
    REMINDERS.some((reminder) => reminder.id === notification.id),
  );
}

/**
 * Schedules a notification every Sunday and Wednesday at 8:00, once allowed
 * to notify.
 * The alarm is not exact, so Android never sends the user to its alarm
 * settings: Samsung delivers it within an hour after 8:00. Returns false when
 * notifications are refused.
 */
export async function enableReminder() {
  let { display } = await LocalNotifications.checkPermissions();
  if (display !== 'granted') {
    ({ display } = await LocalNotifications.requestPermissions());
  }
  if (display !== 'granted') return false;

  await scheduleReminder();
  return true;
}

/**
 * Schedules the reminder again when it is on. The plugin stores the status bar
 * icon by its resource number, which an app update can give to another image,
 * so this runs at each start to rebuild the notifications with the current
 * one. It also adds Wednesday to a reminder set up when it was Sunday only.
 */
export async function refreshReminder() {
  if (await isReminderOn()) await scheduleReminder();
}

/** Stops the weigh-in reminder. */
export async function disableReminder() {
  await LocalNotifications.cancel({
    notifications: REMINDERS.map(({ id }) => ({ id })),
  });
}

/** Replaces the reminder, if any, with one every Sunday and Wednesday at 8:00. */
async function scheduleReminder() {
  await LocalNotifications.schedule({
    notifications: REMINDERS.map(({ id, weekday }) => ({
      id,
      title: 'Pesée',
      body: "C'est l'heure de la pesée.",
      schedule: {
        on: { weekday, hour: 8, minute: 0 },
        allowWhileIdle: true,
      },
      isExactNotification: false,
    })),
  });
}
