import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { AbroadSummary, StudyBreakdownData, TravelBreakdownData } from '../data/payloads.ts'
import type { Status } from '../data/derive.ts'
import { Bar } from './Viz.tsx'
import { Flag, StatusIcon } from './ui.tsx'
import { fmtDate, rowLabel, statusLabel, type Lang } from '../lib/i18n.ts'
import { num } from '../lib/captions.ts'
import { countrySlug } from '../lib/places.ts'
import { langParam } from '../lib/lang.ts'

const activeCount = (c: Partial<Record<Status, number>>) =>
  (c.shut ?? 0) + (c.disputed ?? 0) + (c.restricted ?? 0) + (c.unclear ?? 0)

const words = {
  en: {
    heading: 'Going abroad: study & travel right now',
    sub: 'Where Bangladeshi students and travellers face bans, restrictions, or open paths. Tap any country for sources.',
    tabAll: 'Both',
    tabStudy: 'Abroad study',
    tabTravel: 'Travel',
    studyTitle: 'Abroad study',
    studyUnit: (c: number, u: number) => `${c} ${c === 1 ? 'country' : 'countries'} · ${u} ${u === 1 ? 'uni' : 'unis'}`,
    travelUnit: (c: number, r: number) => `${c} ${c === 1 ? 'country' : 'countries'}${r ? ` · ${r} reopened` : ''}`,
    studySub: (c: number, u: number) => `${c} countries · ${u} universities with active restrictions`,
    byDegree: 'Universities by degree level',
    allUnis: 'All universities',
    checkStudy: 'Check study country',
    travelTitle: 'Abroad travel',
    travelSub: (c: number, r: number) => `${c} countries restrict or ban entry/transit${r ? ` · ${r} reopened` : ''}`,
    entryTransit: 'Tourist visas & transit',
    passportBar: (total: number) => `Bangladesh passport nominal access · ${total} places`,
    vf: 'Visa-free',
    voa: 'On arrival',
    evisa: 'eVisa',
    allTravel: 'All destinations',
    checkTravel: 'Check travel country',
    matrixTitle: 'Country-by-country: study vs travel',
    colCountry: 'Destination',
    colStudy: 'Study',
    colTravel: 'Travel',
    unisTag: (n: number) => `${n} ${n === 1 ? 'uni' : 'unis'}`,
    noIssues: 'No reports',
    // Study category breakdown
    byCountryTitle: 'Where students face university issues · tap a country to filter',
    allCountries: 'All countries',
    studentVisasTitle: 'Country-level student visa restrictions',
    // Travel category breakdown
    passportHeading: 'Where Bangladeshi passport holders can still travel',
    passportNote: (d: string) => `From Wikipedia / Timatic as of ${fmtDate(d)}. Marked entries have active tourist restrictions despite nominal access.`,
    showList: (n: number) => `Show ${n} places`,
    days: (d: number) => `${d}d`,
    warningNote: 'restricted despite nominal access',
  },
  bn: {
    heading: 'বিদেশ যাত্রা: পড়াশোনা ও ভ্রমণের বর্তমান অবস্থা',
    sub: 'বিদেশে পড়তে বা ঘুরতে গিয়ে বাংলাদেশিরা কোথায় নিষেধাজ্ঞা বা সীমাবদ্ধতার মুখে পড়ছেন। সূত্র দেখতে যেকোনো দেশে ট্যাপ করুন।',
    tabAll: 'দুটোই',
    tabStudy: 'বিদেশে পড়াশোনা',
    tabTravel: 'বিদেশ ভ্রমণ',
    studyTitle: 'বিদেশে পড়াশোনা',
    studyUnit: (c: number, u: number) => `${num(c, 'bn')} দেশ · ${num(u, 'bn')} বিশ্ব.`,
    travelUnit: (c: number, r: number) => `${num(c, 'bn')} দেশ${r ? ` · ${num(r, 'bn')} আবার খোলা` : ''}`,
    studySub: (c: number, u: number) => `${num(c, 'bn')}টি দেশ · ${num(u, 'bn')}টি বিশ্ববিদ্যালয়ে সক্রিয় নিষেধাজ্ঞা বা সীমা`,
    byDegree: 'ডিগ্রি অনুযায়ী বিশ্ববিদ্যালয়',
    allUnis: 'সব বিশ্ববিদ্যালয়',
    checkStudy: 'পড়াশোনার দেশ যাচাই',
    travelTitle: 'বিদেশ ভ্রমণ',
    travelSub: (c: number, r: number) => `${num(c, 'bn')}টি দেশে প্রবেশ বা ট্রানজিটে নিষেধাজ্ঞা/সীমা${r ? ` · ${num(r, 'bn')}টি আবার খুলেছে` : ''}`,
    entryTransit: 'ট্যুরিস্ট ভিসা ও ট্রানজিট',
    passportBar: (total: number) => `বাংলাদেশি পাসপোর্টে কাগজে-কলমে প্রবেশাধিকার · ${num(total, 'bn')}টি জায়গা`,
    vf: 'ভিসামুক্ত',
    voa: 'অন-অ্যারাইভাল',
    evisa: 'ই-ভিসা',
    allTravel: 'সব ভ্রমণ গন্তব্য',
    checkTravel: 'ভ্রমণের দেশ যাচাই',
    matrixTitle: 'দেশ অনুযায়ী: পড়াশোনা বনাম ভ্রমণ',
    colCountry: 'দেশ',
    colStudy: 'পড়াশোনা',
    colTravel: 'ভ্রমণ',
    unisTag: (n: number) => `${num(n, 'bn')} বিশ্ব.`,
    noIssues: 'রিপোর্ট নেই',
    byCountryTitle: 'দেশ অনুযায়ী বিশ্ববিদ্যালয়ের নিষেধাজ্ঞা · ছাঁকতে দেশে ট্যাপ করুন',
    allCountries: 'সব দেশ',
    studentVisasTitle: 'দেশভিত্তিক স্টুডেন্ট ভিসার বিধিনিষেধ',
    passportHeading: 'বাংলাদেশি পাসপোর্টে যেসব দেশে এখনও সহজে যাওয়া যায়',
    passportNote: (d: string) => `উইকিপিডিয়া / টিম্যাটিক (${fmtDate(d, 'bn')})। চিহ্নিত দেশগুলোতে কাগজে প্রবেশাধিকার থাকলেও বর্তমানে বিধিনিষেধ আছে।`,
    showList: (n: number) => `${num(n, 'bn')}টি দেশ দেখুন`,
    days: (d: number) => `${num(d, 'bn')} দিন`,
    warningNote: 'কাগজে সুবিধা থাকলেও বর্তমানে সীমিত',
  },
} satisfies Record<Lang, unknown>

/** Home-page visual overview splitting Abroad Study and Abroad Travel with a country-by-country matrix. */
export function AbroadBoard({ data, lang }: { data: AbroadSummary; lang: Lang }) {
  const w = words[lang]
  const L = langParam(lang)
  const [view, setView] = useState<'all' | 'study' | 'travel'>('all')
  const uniActive = data.study.unis.reported - data.study.unis.reopened
  const filtered = data.matrix.filter((r) => (view === 'study' ? r.study !== 'none' : view === 'travel' ? r.visit !== 'none' : true))
  const pp = data.travel.passport

  return (
    <section className="pad" id="abroad" style={{ scrollMarginTop: 12 }}>
      <div className="ab-head">
        <div>
          <h2 className="an" style={{ fontSize: 'clamp(26px, 7vw, 36px)' }}>{w.heading}</h2>
          <p className="lab" style={{ marginTop: 4 }}>{w.sub}</p>
        </div>
        <div className="seg" role="group" aria-label={w.heading}>
          {(['all', 'study', 'travel'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>
              {k === 'all' ? w.tabAll : k === 'study' ? w.tabStudy : w.tabTravel}
            </button>
          ))}
        </div>
      </div>

      <div className="dgrid ab-cards" style={{ marginTop: 14 }}>
        {view !== 'travel' && (
          <div className="pn ab-card">
            <div className="ab-top">
              <div>
                <p className="lab">{w.studyTitle}</p>
                <p className="an ab-big">{num(uniActive, lang)} <span className="lab ab-sub">{w.studyUnit(data.study.countries, uniActive)}</span></p>
              </div>
              <StatusIcon status="shut" />
            </div>
            <p className="body" style={{ fontSize: 13.5, marginTop: 4 }}>{w.studySub(data.study.countries, uniActive)}</p>
            <div style={{ marginTop: 10 }}>
              <Bar
                counts={{
                  shut: data.study.unis.shut,
                  disputed: data.study.unis.disputed,
                  restricted: data.study.unis.restricted,
                  unclear: data.study.unis.unclear,
                  reopened: data.study.unis.reopened,
                  none: data.study.unis.total - data.study.unis.reported,
                }}
                label={w.studySub(data.study.countries, uniActive)}
              />
            </div>
            <p className="lab" style={{ marginTop: 14 }}>{w.byDegree}</p>
            <div className="ab-lvls">
              {data.study.levels.map((lv) => (
                <div key={lv.row} className="ab-lvl">
                  <span className="lab">{rowLabel[lang][lv.row]}</span>
                  <Bar counts={lv.counts} label={`${rowLabel[lang][lv.row]}: ${activeCount(lv.counts)}`} />
                  <b className="an">{num(activeCount(lv.counts), lang)}</b>
                </div>
              ))}
            </div>
            <div className="ab-links">
              <Link to="/{-$lang}/$category" params={{ lang: L, category: 'universities' }} className="more">{w.allUnis}<span className="chev">→</span></Link>
              <Link to="/{-$lang}/check" params={{ lang: L }} search={{ p: 'study' }} className="more">{w.checkStudy}<span className="chev">→</span></Link>
            </div>
          </div>
        )}

        {view !== 'study' && (
          <div className="pn ab-card">
            <div className="ab-top">
              <div>
                <p className="lab">{w.travelTitle}</p>
                <p className="an ab-big">{num(data.travel.countries, lang)} <span className="lab ab-sub">{w.travelUnit(data.travel.countries, data.travel.tourism.reopened)}</span></p>
              </div>
              <StatusIcon status="restricted" />
            </div>
            <p className="body" style={{ fontSize: 13.5, marginTop: 4 }}>{w.travelSub(data.travel.countries, data.travel.tourism.reopened)}</p>
            <div style={{ marginTop: 10 }}>
              <Bar
                counts={{
                  shut: data.travel.tourism.shut,
                  disputed: data.travel.tourism.disputed,
                  restricted: data.travel.tourism.restricted,
                  unclear: data.travel.tourism.unclear,
                  reopened: data.travel.tourism.reopened,
                  none: data.travel.tourism.total - data.travel.tourism.reported,
                }}
                label={w.travelSub(data.travel.countries, data.travel.tourism.reopened)}
              />
            </div>
            <p className="lab" style={{ marginTop: 14 }}>{w.entryTransit}</p>
            <div className="ab-lvls">
              {data.travel.rows.map((tr) => (
                <div key={tr.row} className="ab-lvl">
                  <span className="lab">{rowLabel[lang][tr.row]}</span>
                  <Bar counts={tr.counts} label={`${rowLabel[lang][tr.row]}: ${activeCount(tr.counts)}`} />
                  <b className="an">{num(activeCount(tr.counts), lang)}</b>
                </div>
              ))}
            </div>
            <p className="lab" style={{ marginTop: 14 }}>{w.passportBar(pp.total)}</p>
            <div className="ab-ppbar" role="img" aria-label={`${pp.visaFree} ${w.vf}, ${pp.voa} ${w.voa}, ${pp.evisa} ${w.evisa}`}>
              <i className="vf" style={{ flex: pp.visaFree }} />
              <i className="voa" style={{ flex: pp.voa }} />
              <i className="ev" style={{ flex: pp.evisa }} />
            </div>
            <p className="lab legend" style={{ marginTop: 6 }}>
              <span><i className="reopened" />{num(pp.visaFree, lang)} {w.vf}</span>
              <span><i className="restricted" />{num(pp.voa, lang)} {w.voa}</span>
              <span><i />{num(pp.evisa, lang)} {w.evisa}</span>
            </p>
            <div className="ab-links">
              <Link to="/{-$lang}/$category" params={{ lang: L, category: 'tourism' }} className="more">{w.allTravel}<span className="chev">→</span></Link>
              <Link to="/{-$lang}/check" params={{ lang: L }} search={{ p: 'visit' }} className="more">{w.checkTravel}<span className="chev">→</span></Link>
            </div>
          </div>
        )}
      </div>

      <div className="pn ab-mat-wrap" style={{ marginTop: 14 }}>
        <div className="ab-mat-hdr">
          <p className="lab">{w.matrixTitle} · {num(filtered.length, lang)}</p>
        </div>
        <div className="ab-mat">
          {filtered.map((r) => (
            <div key={r.code} className="ab-mrow">
              <Link to="/{-$lang}/in/$country" params={{ lang: L, country: countrySlug(r.code) }} className="ab-cname tap">
                <Flag code={r.code} />
                <span className="nm">{r.name[lang]}</span>
              </Link>
              <div className="ab-pills">
                {view !== 'travel' && (
                  <Link
                    to="/{-$lang}/check"
                    params={{ lang: L }}
                    search={{ c: r.code, p: 'study' }}
                    className={`ab-pill s-${r.study}`}
                    title={`${r.name[lang]} · ${w.colStudy}: ${statusLabel[lang][r.study]}`}
                  >
                    <StatusIcon status={r.study} />
                    <span>{w.colStudy}: {r.studyUnis > 0 ? `${w.unisTag(r.studyUnis)} · ${statusLabel[lang][r.study]}` : statusLabel[lang][r.study]}</span>
                  </Link>
                )}
                {view !== 'study' && (
                  <Link
                    to="/{-$lang}/check"
                    params={{ lang: L }}
                    search={{ c: r.code, p: 'visit' }}
                    className={`ab-pill s-${r.visit}`}
                    title={`${r.name[lang]} · ${w.colTravel}: ${statusLabel[lang][r.visit]}`}
                  >
                    <StatusIcon status={r.visit} />
                    <span>{w.colTravel}: {statusLabel[lang][r.visit]}</span>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Category-page visual breakdown for /universities: country chart (filters list), degree levels & student visas. */
export function StudyBreakdown({
  data,
  lang,
  selectedCountry,
  onSelectCountry,
}: {
  data: StudyBreakdownData
  lang: Lang
  selectedCountry: string | null
  onSelectCountry: (code: string | null) => void
}) {
  const w = words[lang]
  const L = langParam(lang)
  const max = Math.max(1, ...data.byCountry.map((c) => c.total))
  return (
    <div className="dgrid" style={{ marginTop: 16 }}>
      <div className="pn ab-card">
        <div className="ab-top" style={{ marginBottom: 8 }}>
          <p className="lab">{w.byCountryTitle}</p>
          {selectedCountry && (
            <button type="button" className="chip on" style={{ margin: 0, padding: '5px 8px', fontSize: 11 }} onClick={() => onSelectCountry(null)}>
              {w.allCountries} ×
            </button>
          )}
        </div>
        <div className="ab-cchart">
          {data.byCountry.map((c) => {
            const on = selectedCountry === c.code
            return (
              <button
                key={c.code}
                type="button"
                className={`ab-crow${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => onSelectCountry(on ? null : c.code)}
              >
                <span className="ab-clab"><Flag code={c.code} /> <span>{c.name[lang]}</span></span>
                <span className="ab-cbar-wrap">
                  <span style={{ width: `${Math.max(8, Math.round((c.total / max) * 100))}%`, display: 'block' }}>
                    <Bar counts={c.counts} />
                  </span>
                </span>
                <b className="an">{num(c.active, lang)}</b>
              </button>
            )
          })}
        </div>
      </div>

      <div className="pn ab-card">
        <p className="lab">{w.byDegree}</p>
        <div className="ab-lvls" style={{ marginTop: 8 }}>
          {data.byLevel.map((lv) => (
            <div key={lv.row} className="ab-lvl">
              <span className="lab">{rowLabel[lang][lv.row]}</span>
              <Bar counts={lv.counts} label={`${rowLabel[lang][lv.row]}: ${activeCount(lv.counts)}`} />
              <b className="an">{num(activeCount(lv.counts), lang)}</b>
            </div>
          ))}
        </div>

        {data.studentVisas.length > 0 && (
          <>
            <p className="lab" style={{ marginTop: 16 }}>{w.studentVisasTitle}</p>
            <div style={{ marginTop: 6 }}>
              {data.studentVisas.map((sv) => (
                <Link key={sv.id} to="/{-$lang}/$category/$id" params={{ lang: L, category: 'countries', id: sv.id }} className="row tap">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <Flag code={sv.code} />
                    <span className="nm">{sv.name[lang]}</span>
                  </span>
                  <span className="st"><StatusIcon status={sv.status} /> {statusLabel[lang][sv.status]}</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** Category-page visual breakdown for /tourism: entry vs transit split + Bangladesh passport visa-free/VoA/eVisa access. */
export function TravelBreakdown({ data, lang }: { data: TravelBreakdownData; lang: Lang }) {
  const w = words[lang]
  const pp = data.passport
  const accessTitle = { 'visa-free': w.vf, voa: w.voa, evisa: w.evisa } as const
  const totalAccess = pp ? pp.groups.reduce((n, g) => n + g.items.length, 0) : 0
  return (
    <div className="dgrid" style={{ marginTop: 16 }}>
      <div className="pn ab-card">
        <p className="lab">{w.entryTransit}</p>
        <div className="ab-lvls" style={{ marginTop: 10 }}>
          {data.byRow.map((r) => (
            <div key={r.row} className="ab-lvl">
              <span className="lab">{rowLabel[lang][r.row]}</span>
              <Bar counts={r.counts} label={`${rowLabel[lang][r.row]}: ${activeCount(r.counts)}`} />
              <b className="an">{num(activeCount(r.counts), lang)}</b>
            </div>
          ))}
        </div>
      </div>

      {pp && (
        <div className="pn ab-card">
          <p className="lab">{w.passportHeading} · {num(totalAccess, lang)}</p>
          <div className="ab-ppbar" style={{ marginTop: 10 }} role="img" aria-label={w.passportBar(totalAccess)}>
            {pp.groups.map((g) => (
              <i key={g.access} className={g.access === 'visa-free' ? 'vf' : g.access === 'voa' ? 'voa' : 'ev'} style={{ flex: g.items.length }} />
            ))}
          </div>
          <p className="lab legend" style={{ marginTop: 6 }}>
            {pp.groups.map((g) => (
              <span key={g.access}>
                <i className={g.access === 'visa-free' ? 'reopened' : g.access === 'voa' ? 'restricted' : ''} />
                {num(g.items.length, lang)} {accessTitle[g.access]}
              </span>
            ))}
          </p>
          <p className="lab" style={{ marginTop: 8, opacity: 0.9 }}>{w.passportNote(pp.retrieved)}</p>
          <div className="ab-vf-groups">
            {pp.groups.map((g) => (
              <details key={g.access} className="hb-fold ab-vf-det">
                <summary className="row tap" style={{ cursor: 'pointer' }}>
                  <span style={{ fontWeight: 800 }}>{accessTitle[g.access]}</span>
                  <span className="lab">{w.showList(g.items.length)} ▾</span>
                </summary>
                <div className="ab-vf-grid">
                  {g.items.map((d) => (
                    <span key={d.country} className={`ab-vf-item${d.restricted ? ' warn' : ''}`} title={d.restricted ? `${d.name} — ${w.warningNote}` : d.name}>
                      <Flag code={d.country} />
                      <span>{lang === 'bn' ? d.nameBn : d.name}</span>
                      {d.days ? <small>{w.days(d.days)}</small> : null}
                      {d.restricted ? <StatusIcon status={d.restricted} /> : null}
                    </span>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
