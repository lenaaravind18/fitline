// Only runs inside the Android app (Capacitor). In a browser these imports are never loaded.
export const isNative = typeof window !== 'undefined' && 'Capacitor' in window && !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

export async function setNativeTheme(theme: 'dark' | 'light') {
  if (!isNative) return
  const { StatusBar, Style } = await import('@capacitor/status-bar')
  await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }).catch(() => {})
  await StatusBar.setBackgroundColor({ color: theme === 'dark' ? '#17181b' : '#ffffff' }).catch(() => {})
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
