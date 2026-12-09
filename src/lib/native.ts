// Only runs inside the Android app (Capacitor). In a browser these imports are never loaded.
export const isNative = typeof window !== 'undefined' && 'Capacitor' in window && !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

export async function setNativeTheme(theme: 'dark' | 'light') {
  if (!isNative) return
  const { StatusBar, Style } = await import('@capacitor/status-bar')
  // The app draws edge to edge (see MainActivity): bars are transparent, only their icons follow the theme.
  ;(window as unknown as { FitwiseNative?: { setTheme: (t: string) => void } }).FitwiseNative?.setTheme(theme)
  await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }).catch(() => {})
}

/** Android back button: go back inside the app, and leave the app from the home screen. */
export async function setupNative(theme: 'dark' | 'light') {
  if (!isNative) return
  setNativeTheme(theme)
  const { App } = await import('@capacitor/app')
  App.addListener('backButton', () => {
    const home = location.hash === '' || location.hash === '#/' || location.hash === '#/welcome'
    if (home) App.exitApp()
    else history.back()
  })
}

const REMINDER_ID = 9001

/**
 * Schedules (or cancels) Scout's daily reminder on the phone. Returns 'ok', 'denied' when notifications
 * are blocked, or 'old-app' when the installed app predates reminders.
 */
export async function setDailyReminder(on: boolean, hour: number, role: string): Promise<'ok' | 'denied' | 'old-app' | 'web'> {
  if (!isNative) return 'web'
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] }).catch(() => {})
    if (!on) return 'ok'
    const perm = await LocalNotifications.requestPermissions()
    if (perm.display !== 'granted') return 'denied'
    await LocalNotifications.schedule({
      notifications: [{
        id: REMINDER_ID,
        title: 'Your nxtrole digest is ready',
        body: `See today's new ${role || 'job'} matches and anything due a follow-up.`,
        schedule: { on: { hour, minute: 0 }, allowWhileIdle: true },
        smallIcon: 'ic_stat_nxtrole',
      }],
    })
    return 'ok'
  } catch {
    return 'old-app'
  }
}
