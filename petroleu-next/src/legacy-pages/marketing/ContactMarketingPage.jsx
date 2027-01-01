'use client'

import { MapPin, Phone, Mail, Clock } from 'lucide-react'
import { SiteHeader } from '../../components/marketing/SiteHeader'
import { SiteFooter } from '../../components/marketing/SiteFooter'
import { MarketingSeo } from '../../components/marketing/MarketingSeo'
import { MarketingPageJsonLd } from '../../components/marketing/MarketingJsonLd'
import { ContactForm } from '../../components/marketing/ContactForm'
import { FaqSection } from '../../components/marketing/FaqSection'
import { MBadge } from '../../components/marketing/ui'
import { websiteContent, withBestPrefix } from '../../content/websiteContent'
import { useCmsQuery } from '../../hooks/useCmsQuery'
import { useMarketLocale } from '../../context/MarketLocaleContext'
import { resolveContactEmails, resolveContactPhoneGroups } from '../../utils/contactDetails'

export default function ContactMarketingPage() {
  const { market } = useMarketLocale()
  const { data: heroData } = useCmsQuery(['hero', 'contact'], '/hero/contact')
  const { data: settingsRaw } = useCmsQuery(['settings'], '/settings')
  const { data: faqRaw } = useCmsQuery(['faq', 'contact'], '/faqs', {
    config: { params: { page: 'contact' } },
  })

  const settingsMap = settingsRaw && typeof settingsRaw === 'object' ? settingsRaw : {}
  const primaryEmail =
    market === 'af'
      ? settingsMap.email || settingsMap.contact_email || settingsMap.primary_email || null
      : settingsMap.sales_email || settingsMap.contact_email || settingsMap.primary_email || websiteContent.footer.email
  const phone =
    market === 'af'
      ? settingsMap.phone || settingsMap.contact_phone || null
      : settingsMap.phone || settingsMap.contact_phone || websiteContent.footer.phone
  const phoneTel =
    market === 'af'
      ? settingsMap.phone_tel || settingsMap.phoneTel || phone
      : settingsMap.phone_tel || settingsMap.phoneTel || websiteContent.brand.phoneTel
  const contactEmails = resolveContactEmails({ primaryEmail, settings: settingsMap })
  const { primary: primaryPhoneObj, groups: phoneGroups } = resolveContactPhoneGroups({
    primaryPhone: phone,
    primaryPhoneTel: phoneTel,
    settings: settingsMap,
  })
  const address =
    settingsMap.address ||
    settingsMap.contact_address ||
    (market === 'af' ? null : websiteContent.footer.address)
  const businessHours = settingsMap.business_hours || 'Mon-Fri: 9am - 6pm'
  const faqs = Array.isArray(faqRaw) ? faqRaw : []

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingSeo path="/contact" />
      <MarketingPageJsonLd path="/contact" />
      <SiteHeader />
      <main className="flex-1">
        <section className="bg-gradient-to-br from-primary/5 via-background to-accent/5 py-20">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            {heroData?.badge && (
              <MBadge variant="secondary" className="mb-4">
                {withBestPrefix(heroData.badge)}
              </MBadge>
            )}
            <h1 className="text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              {heroData?.heading || "Let's Talk"}
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg text-muted-foreground">
              {heroData?.subheading ||
                "We'd love to hear from you. Send us a message and our team will get back within one business day."}
            </p>
          </div>
        </section>

        <section className="bg-background py-16">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-foreground">Contact details</h2>
              <p className="text-sm text-muted-foreground">
                Pick whichever channel works best for you — we&apos;re here to help.
              </p>

              <div className="space-y-4">
                {contactEmails.length > 0 && (
                  <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <Mail className="h-5 w-5 text-primary" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">Email</p>
                      <div className="mt-1 flex flex-col gap-1">
                        {contactEmails.map((addr) => (
                          <a
                            key={addr}
                            href={`mailto:${addr}`}
                            className="break-all text-sm font-medium text-foreground hover:text-primary"
                            dir="ltr"
                          >
                            {addr}
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                {(primaryPhoneObj || phoneGroups.length > 0) && (
                  <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <Phone className="h-5 w-5 text-primary" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1 space-y-3">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">Phone</p>
                      {primaryPhoneObj && (
                        <div>
                          <a
                            href={`tel:${primaryPhoneObj.tel}`}
                            className="text-sm font-medium text-foreground hover:text-primary"
                            dir="ltr"
                          >
                            {primaryPhoneObj.display}
                          </a>
                        </div>
                      )}
                      {phoneGroups.map((group) => (
                        <div key={group.country}>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {group.country}
                          </p>
                          <div className="mt-1 flex flex-col gap-1">
                            {group.phones.map((p) => (
                              <a
                                key={p.tel}
                                href={`tel:${p.tel}`}
                                className="text-sm font-medium text-foreground hover:text-primary"
                                dir="ltr"
                              >
                                {p.display}
                              </a>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {address && (
                  <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <MapPin className="h-5 w-5 text-primary" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">UK Office</p>
                      <span className="text-sm font-medium text-foreground break-words">{address}</span>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <Clock className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">Hours</p>
                    <span className="text-sm font-medium text-foreground">{businessHours}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
              <ContactForm />
            </div>
          </div>
        </section>

        {faqs.length > 0 && (
          <FaqSection
            heading="Common questions"
            subheading="Quick answers to questions we get often"
            items={faqs.map((f) => ({ id: f.id, question: f.question, answer: f.answer }))}
          />
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
