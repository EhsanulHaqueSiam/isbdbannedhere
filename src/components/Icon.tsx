const paths = {
  whatsapp: <><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z" /><path d="M9 9.5c.3 2 2.5 4.3 5 5" /></>,
  messenger: <><path d="M12 3.5c-4.7 0-8.5 3.4-8.5 7.8 0 2.4 1.2 4.6 3 6V21l3-1.6c.8.2 1.6.3 2.5.3 4.7 0 8.5-3.4 8.5-7.8S16.7 3.5 12 3.5z" /><path d="M7.5 13.5l3-3 2.5 2 3.5-3.5" /></>,
  facebook: <path d="M14.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4a20 20 0 0 0-2.4-.1c-2.4 0-3.9 1.4-3.9 4v2.2H8.6v3h2.7V21" />,
  instagram: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r=".6" /></>,
  x: <path d="M4 4l16 16M20 4L4 20" />,
  telegram: <path d="M21 4L3 11l6 2.2M21 4l-3 16-7.5-6.2M21 4L9 13.2v5.3l2.8-3.3" />,
  copy: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  download: <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" />,
  share: <path d="M12 15V4m-4 4l4-4 4 4M6 11v8.5h12V11" />,
  photo: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M20.5 16l-5-5-8 8" /></>,
  warn: <><path d="M12 3.5L21.5 20h-19z" /><path d="M12 9.5v4.5" /><circle cx="12" cy="17" r=".6" /></>,
  doc: <><rect x="8" y="8" width="12" height="12" rx="1.5" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></>,
}
export type IconName = keyof typeof paths

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>{paths[name]}</svg>
}
