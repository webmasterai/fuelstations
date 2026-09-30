import { Phone, Mail } from 'lucide-react'
import { useCmsQuery } from '../../hooks/useCmsQuery'
import { unwrapSectionData } from '../../utils/unwrapSectionData'

const linkClass =
  'inline-flex items-center gap-1.5 text-primary-foreground/90 transition-colors hover:text-primary-foreground whitespace-nowrap'

/**
 * Top bar reads from CMS layout header for the active market/locale.
 * Public API flattens section `data` onto the payload root — use unwrapSectionData.
 */
export function ContactTopBar() {
  const { data: layoutHeader } = useCmsQuery(['layout', 'header'], '/layout/header')
  const { data: settings } = useCmsQuery(['settings', 'topbar'], '/settings')
  const { data: announcements } = useCmsQuery(['nav', 'announcement'], '/navigation', {
    config: { params: { location: 'announcement' } },
  })

  const hd = unwrapSectionData(layoutHeader)

  if (hd.top_bar_enabled === false) return null

  const phone = hd.phone || settings?.phone || null
  let phoneTel = null
  if (hd.phone_tel) phoneTel = hd.phone_tel
  else if (settings?.phone_tel) phoneTel = settings.phone_tel
  else if (settings?.whatsapp) phoneTel = `+${String(settings.whatsapp).replace(/^\+/, '')}`

  const email = hd.email || settings?.sales_email || settings?.contact_email || null
  const announcement =
    hd.top_bar_left_text ||
    (Array.isArray(announcements) && announcements[0]?.label) ||
    settings?.announcement_text ||
    null

  const phoneLabel = hd.phone_label || settings?.ui_phone_label || null
  const emailLabel = hd.email_label || settings?.ui_email_label || null

  const hasContacts = Boolean((phone && phoneTel && phoneLabel) || (email && emailLabel))
  if (!announcement && !hasContacts) return null

  return (
    <div className="bg-primary text-primary-foreground">
      <div className="container mx-auto flex h-8 max-w-7xl items-center justify-between gap-3 px-4 sm:h-9">
        {announcement ? (
          <p className="hidden truncate text-[11px] font-medium text-primary-foreground/90 md:block sm:text-xs">
            {announcement}
          </p>
        ) : (
          <span className="hidden md:block" />
        )}

        <div className="flex w-full items-center justify-end gap-3 sm:gap-5 md:w-auto">
          {phone && phoneTel && phoneLabel ? (
            <a href={`tel:${phoneTel}`} className={linkClass} dir="ltr">
              <Phone className="h-3 w-3 shrink-0 text-primary-foreground" aria-hidden />
              <span className="text-[11px] sm:text-xs">
                {phoneLabel}: <span className="font-medium">{phone}</span>
              </span>
            </a>
          ) : null}

          {email && emailLabel ? (
            <a href={`mailto:${email}`} className={`${linkClass} hidden md:inline-flex`} dir="ltr">
              <Mail className="h-3 w-3 shrink-0 text-primary-foreground" aria-hidden />
              <span className="text-[11px] sm:text-xs">
                {emailLabel}: <span className="font-medium">{email}</span>
              </span>
            </a>
          ) : null}
        </div>
      </div>
    </div>
  )
}
