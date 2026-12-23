import { HeadContent, Scripts, createRootRoute, useRouterState } from '@tanstack/react-router'
import appCss from '../styles.css?url'
import { IconSprite } from '../components/ui.tsx'
import { ConsentBar } from '../components/Consent.tsx'

// Applied before paint so a reader who picked Red doesn't flash black (Night is the default). Then: prerendered pages are served as static files before the
// Worker runs, so the move from http, workers.dev and www to https on the domain happens here too, not only in src/server.ts.
const themeScript = "try{if(localStorage.getItem('isbd:theme')==='red')document.documentElement.dataset.theme='red'}catch(e){};if(location.protocol!=='https:'&&location.hostname!=='localhost'&&!location.hostname.startsWith('127.')||/\\.workers\\.dev$|^www\\./.test(location.hostname))location.replace('https://isbdbannedhere.site'+location.pathname+location.search+location.hash)"

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Is BD banned here?' },
      { name: 'description', content: 'Which universities, companies, cities, publications, destinations and countries have shut out Bangladeshis, since when, and the receipts.' },
      { name: 'theme-color', content: '#000000' },
      { property: 'og:site_name', content: 'Is BD banned here?' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'preload', href: '/fonts/anton.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'alternate', type: 'application/rss+xml', title: 'Is BD banned here? New bans', href: '/feed.xml' },
    ],
  }),
  shellComponent: Shell,
})

function Shell({ children }: { children: React.ReactNode }) {
  const bn = useRouterState({ select: (s) => s.location.pathname === '/bn' || s.location.pathname.startsWith('/bn/') })
  return (
    <html lang={bn ? 'bn' : 'en'}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <HeadContent />
      </head>
      <body>
        <IconSprite />
        {children}
        <ConsentBar />
        <Scripts />
      </body>
    </html>
  )
}
