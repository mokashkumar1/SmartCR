export function navigationSection(pathname) {
  if (pathname === '/') return '/'
  if (/^\/(classes|take|quick)(\/|$)/.test(pathname)) return '/classes'
  if (/^\/students(\/|$)/.test(pathname)) return '/students'
  if (/^\/(history|stats|summary)(\/|$)/.test(pathname)) return '/history'
  if (pathname === '/low-attendance') return '/low-attendance'
  if (pathname === '/settings') return '/settings'
  return null
}
