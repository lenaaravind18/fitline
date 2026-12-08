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
