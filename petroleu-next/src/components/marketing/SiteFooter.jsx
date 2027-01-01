import { Link } from 'react-router-dom'
import { Mail, Phone, MapPin } from 'lucide-react'
import { useCmsQuery } from '../../hooks/useCmsQuery'
import { useMarketLocale } from '../../context/MarketLocaleContext'
import { PMS_APP_URL, pmsAppHref } from '../../config/pmsApp'
import { marketPath } from '../../utils/marketPath'
import { FooterLanguageSwitcher } from './FooterLanguageSwitcher'
import { unwrapSectionData } from '../../utils/unwrapSectionData'
import { resolveContactEmails, resolveContactPhoneGroups } from '../../utils/contactDetails'

const FacebookIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.51 1.49-3.9 3.77-3.9 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.77l-.44 2.91h-2.33V22c4.78-.76 8.44-4.92 8.44-9.94z" />
  </svg>
)

const InstagramIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16zm0 1.62c-3.15 0-3.5.01-4.74.07-1.07.05-1.65.23-2.04.38-.51.2-.88.44-1.27.83-.39.39-.63.76-.83 1.27-.15.39-.33.97-.38 2.04-.06 1.24-.07 1.59-.07 4.74s.01 3.5.07 4.74c.05 1.07.23 1.65.38 2.04.2.51.44.88.83 1.27.39.39.76.63 1.27.83.39.15.97.33 2.04.38 1.24.06 1.59.07 4.74.07s3.5-.01 4.74-.07c1.07-.05 1.65-.23 2.04-.38.51-.2.88-.44 1.27-.83.39-.39.63-.76.83-1.27.15-.39.33-.97.38-2.04.06-1.24.07-1.59.07-4.74s-.01-3.5-.07-4.74c-.05-1.07-.23-1.65-.38-2.04a3.43 3.43 0 0 0-.83-1.27 3.43 3.43 0 0 0-1.27-.83c-.39-.15-.97-.33-2.04-.38-1.24-.06-1.59-.07-4.74-.07zm0 2.76a5.46 5.46 0 1 1 0 10.92 5.46 5.46 0 0 1 0-10.92zm0 9a3.54 3.54 0 1 0 0-7.08 3.54 3.54 0 0 0 0 7.08zm5.69-9.21a1.28 1.28 0 1 1-2.56 0 1.28 1.28 0 0 1 2.56 0z" />
  </svg>
)

const LinkedinIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zM8.34 17.34V10.4H6.06v6.94h2.28zM7.2 9.36a1.32 1.32 0 1 0 0-2.64 1.32 1.32 0 0 0 0 2.64zm10.14 7.98v-3.8c0-2.04-1.09-2.99-2.55-2.99-1.18 0-1.7.65-1.99 1.1V10.4h-2.28c.03.64 0 6.94 0 6.94h2.28v-3.88c0-.21.01-.41.07-.56.17-.41.55-.84 1.19-.84.84 0 1.18.64 1.18 1.58v3.7h2.1z" />
  </svg>
)

const YoutubeIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M23.5 6.51a2.78 2.78 0 0 0-1.95-2C19.79 4 12 4 12 4s-7.79 0-9.55.51a2.78 2.78 0 0 0-1.95 2A29.94 29.94 0 0 0 0 12a29.94 29.94 0 0 0 .5 5.49 2.78 2.78 0 0 0 1.95 2C4.21 20 12 20 12 20s7.79 0 9.55-.51a2.78 2.78 0 0 0 1.95-2A29.94 29.94 0 0 0 24 12a29.94 29.94 0 0 0-.5-5.49zM9.6 15.57V8.43L15.82 12 9.6 15.57z" />
  </svg>
)

function formatCopyright(template, siteName) {
  const year = String(new Date().getFullYear())
  const site = siteName || 'Petroleu'
  const raw = String(template || '').trim()
  if (!raw) return `© ${year} ${site}. All rights reserved.`
  return raw.replaceAll('{year}', year).replaceAll('{site}', site)
}

export function SiteFooter() {
  const { routePrefix, market } = useMarketLocale()
  const { data: s = {} } = useCmsQuery(['settings', 'footer'], '/settings')
  const { data: layoutFooter } = useCmsQuery(['layout', 'footer'], '/layout/footer')
  const footerData = unwrapSectionData(layoutFooter)
  const { data: headerNav, isFetched: headerFetched } = useCmsQuery(
    ['nav', 'header', 'footer-reuse'],
    '/navigation',
    {
      config: { params: { location: 'header' } },
    },
  )
  const { data: megaNav, isFetched: megaFetched } = useCmsQuery(
    ['nav', 'mega', 'footer-reuse'],
    '/navigation',
    {
      config: { params: { location: 'mega' } },
    },
  )
  const mp = (path) => marketPath(path, routePrefix)

  const logoUrl = layoutFooter?.image_url || '/media/fuelstation-logo.png'
  const logoAlt =
    layoutFooter?.image_alt || layoutFooter?.title || footerData.brand_name || 'FuelStation'

  const siteName =
    layoutFooter?.title || footerData.brand_name || s.site_name || 'FuelStation'
  const description =
    layoutFooter?.description || s.footer_description || s.site_tagline || ''

  const phone = footerData.phone || s.phone || null
  const phoneTel = footerData.phone_tel || s.phone_tel || null
  const email =
    footerData.email || s.sales_email || s.contact_email || s.primary_email || null
  const contactEmails = resolveContactEmails({ primaryEmail: email, settings: s })
  const { primary: primaryPhoneObj, groups: phoneGroups } = resolveContactPhoneGroups({
    primaryPhone: phone,
    primaryPhoneTel: phoneTel,
    settings: s,
  })
  // Never use address_pk on Afghanistan (or any non-PK) pages
  const address =
    footerData.address || s.address || (market === 'pk' ? s.address_pk : null) || null
  const ukGroup = phoneGroups.find((g) => g.country.toUpperCase() === 'UK')
  const nonUkPhoneGroups = phoneGroups.filter((g) => g.country.toUpperCase() !== 'UK')
  const hasContactCol = Boolean(
    primaryPhoneObj || ukGroup || nonUkPhoneGroups.length > 0 || contactEmails.length > 0 || address,
  )
  const footerCredit = footerData.footer_credit || s.footer_credit || null
  const copyrightText = formatCopyright(footerData.copyright_text, siteName)

  const mapNavLinks = (rows) =>
    Array.isArray(rows)
      ? rows.map((n) => ({
          label: n.label,
          to: n.url?.startsWith('http') ? n.url : mp(n.url || '/'),
        }))
      : null

  const cmsHeaderLinks =
    headerFetched && Array.isArray(headerNav) ? mapNavLinks(headerNav) : null
  const cmsMegaLinks = megaFetched && Array.isArray(megaNav) ? mapNavLinks(megaNav) : null

  // After CMS responds, use CMS only (empty = nothing). No hardcoded PK link invent.
  const productLinks = cmsHeaderLinks !== null ? cmsHeaderLinks.slice(0, 6) : []
  const resourceLinks = (cmsMegaLinks !== null ? cmsMegaLinks : []).filter((l) => {
    const to = String(l.to || l.href || '')
    return !/\/docs(\/|$)/.test(to) && !to.includes('openapi.json')
  })

  const companyLinks = [
    {
      label:
        footerData.about_label ||
        s.ui_about_us ||
        cmsHeaderLinks?.find((l) => l.to?.includes('about'))?.label ||
        null,
      to: mp('/about'),
    },
    {
      label:
        footerData.contact_label ||
        cmsHeaderLinks?.find((l) => l.to?.includes('contact'))?.label ||
        s.ui_contact ||
        null,
      to: mp('/contact'),
    },
    ...(PMS_APP_URL
      ? [
          {
            label: footerData.login_label || s.ui_login || null,
            external: true,
            href: pmsAppHref('/login'),
          },
        ]
      : [{ label: footerData.login_label || s.ui_login || null, to: mp('/contact') }]),
    {
      label: footerData.get_started_label || s.ui_start_trial || s.ui_get_started || null,
      to: mp('/get-started'),
    },
  ].filter((l) => l.label)

  const legalLinks = [
    {
      label: footerData.privacy_label || s.ui_privacy_policy || null,
      to: mp('/privacy-policy'),
    },
    ...(footerData.terms_label
      ? [{ label: footerData.terms_label, to: mp('/contact') }]
      : []),
    ...(footerData.refund_label
      ? [{ label: footerData.refund_label, to: mp('/contact') }]
      : []),
    {
      label: footerData.admin_login_label || s.ui_admin_login || null,
      to: '/admin/login',
    },
  ].filter((l) => l.label)

  const headingProduct = footerData.heading_product || s.ui_product || null
  const headingResources = footerData.heading_resources || s.ui_resources || null
  const headingCompany = footerData.heading_company || s.ui_company || null
  const headingLegal = footerData.heading_legal || s.ui_legal || null
  const languageLabel = footerData.language_label || null

  const socialList = [
    {
      url: footerData.facebook_url || s.facebook_url,
      label: 'Facebook',
      icon: <FacebookIcon className="h-4 w-4" />,
    },
    {
      url: footerData.instagram_url || s.instagram_url,
      label: 'Instagram',
      icon: <InstagramIcon className="h-4 w-4" />,
    },
    {
      url: footerData.linkedin_url || s.linkedin_url,
      label: 'LinkedIn',
      icon: <LinkedinIcon className="h-4 w-4" />,
    },
    {
      url: footerData.youtube_url || s.youtube_url,
      label: 'YouTube',
      icon: <YoutubeIcon className="h-4 w-4" />,
    },
  ].filter((x) => Boolean(x.url))

  const renderLink = (l) => {
    if (l.external) {
      return (
        <a
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {l.label}
        </a>
      )
    }
    if (l.to && l.to.includes('#')) {
      return (
        <a href={l.to} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
          {l.label}
        </a>
      )
    }
    return (
      <Link to={l.to} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
        {l.label}
      </Link>
    )
  }

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Column 1: Brand */}
          <div className="min-w-0">
            <Link to={mp('/')} className="inline-flex items-center" aria-label={siteName}>
              <img
                src={logoUrl}
                alt={logoAlt}
                className="h-10 w-auto max-w-[210px] object-contain sm:h-11 sm:max-w-[240px]"
              />
            </Link>

            {description ? (
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">{description}</p>
            ) : null}

            {socialList.length > 0 ? (
              <div className="mt-5 flex items-center gap-3">
                {socialList.map((social) => (
                  <a
                    key={social.label}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                    aria-label={social.label}
                  >
                    {social.icon}
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          {/* Column 2: Contact details (UK, UAE, Email) */}
          {hasContactCol ? (
            <div className="min-w-0 space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                Contact
              </h3>

              {primaryPhoneObj ? (
                <div className="flex items-center gap-2.5 text-sm leading-snug text-muted-foreground">
                  <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                  <a href={`tel:${primaryPhoneObj.tel}`} className="transition-colors hover:text-foreground" dir="ltr">
                    {primaryPhoneObj.display}
                  </a>
                </div>
              ) : null}

              {ukGroup || address ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/80">
                    UK
                  </p>
                  {address ? (
                    <div className="flex items-start gap-2.5 text-sm leading-snug text-muted-foreground">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                      <span className="break-words">{address}</span>
                    </div>
                  ) : null}
                  {ukGroup
                    ? ukGroup.phones.map((p) => (
                        <div key={p.tel} className="flex items-center gap-2.5 text-sm leading-snug text-muted-foreground">
                          <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                          <a
                            href={`tel:${p.tel}`}
                            className="transition-colors hover:text-foreground"
                            dir="ltr"
                          >
                            {p.display}
                          </a>
                        </div>
                      ))
                    : null}
                </div>
              ) : null}

              {nonUkPhoneGroups.map((group) => (
                <div key={group.country} className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/80">
                    {group.country}
                  </p>
                  <div className="space-y-1">
                    {group.phones.map((p) => (
                      <div key={p.tel} className="flex items-center gap-2.5 text-sm leading-snug text-muted-foreground">
                        <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                        <a
                          href={`tel:${p.tel}`}
                          className="transition-colors hover:text-foreground"
                          dir="ltr"
                        >
                          {p.display}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {contactEmails.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/80">
                    Email
                  </p>
                  <div className="space-y-1">
                    {contactEmails.map((addr) => (
                      <div key={addr} className="flex items-center gap-2.5 text-sm leading-snug text-muted-foreground">
                        <Mail className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                        <a
                          href={`mailto:${addr}`}
                          className="break-all transition-colors hover:text-foreground"
                          dir="ltr"
                        >
                          {addr}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Column 3: Product / Resources */}
          {(headingProduct && productLinks.length) || (headingResources && resourceLinks.length) ? (
            <div className="min-w-0 space-y-6">
              {headingProduct && productLinks.length ? (
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                    {headingProduct}
                  </h3>
                  <ul className="mt-3 space-y-2 leading-snug">
                    {productLinks.map((l) => (
                      <li key={l.label}>{renderLink(l)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {headingResources && resourceLinks.length ? (
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                    {headingResources}
                  </h3>
                  <ul className="mt-3 space-y-2 leading-snug">
                    {resourceLinks.map((l) => (
                      <li key={l.label}>{renderLink(l)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Column 4: Company / Legal */}
          <div className="min-w-0 space-y-6">
            {companyLinks.length > 0 ? (
              <div>
                {headingCompany ? (
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                    {headingCompany}
                  </h3>
                ) : null}
                <ul className="mt-3 space-y-2 leading-snug">
                  {companyLinks.map((l) => (
                    <li key={l.label}>{renderLink(l)}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {legalLinks.length > 0 ? (
              <div>
                {headingLegal ? (
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                    {headingLegal}
                  </h3>
                ) : null}
                <ul className="mt-3 space-y-2 leading-snug">
                  {legalLinks.map((l) => (
                    <li key={l.label}>{renderLink(l)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-10 overflow-visible border-t border-border pt-6">
          <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">{copyrightText}</p>
              {footerCredit ? <p className="text-sm text-muted-foreground">{footerCredit}</p> : null}
            </div>
            <FooterLanguageSwitcher label={languageLabel} />
          </div>
        </div>
      </div>
    </footer>
  )
}

export default SiteFooter
