import * as Notifications from 'expo-notifications';

export async function toggleDailyReminder(enable: boolean): Promise<boolean> {
  if (!enable) {
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    return false;
  }

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    status = req.status;
  }
  if (status !== 'granted') {
    throw new Error('Izin notifikasi belum diberikan pada perangkat.');
  }

  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Catat pengeluaran hari ini',
      body: 'Luangkan sebentar untuk mencatat pengeluaran harian Anda di DailySpend.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 20,
      minute: 0,
    },
  });
  return true;
}
