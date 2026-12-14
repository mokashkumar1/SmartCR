import { create } from 'zustand'

const standalone = window.matchMedia('(display-mode: standalone)')

export const useInstallStore = create(() => ({
  prompt: null,
  installed: standalone.matches || window.navigator.standalone === true,
}))

// Capture the browser event before lazy-loaded pages mount.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  useInstallStore.setState({ prompt: event })
})
window.addEventListener('appinstalled', () => {
  useInstallStore.setState({ installed: true, prompt: null })
})
standalone.addEventListener('change', (event) => {
  useInstallStore.setState({ installed: event.matches || window.navigator.standalone === true })
})
