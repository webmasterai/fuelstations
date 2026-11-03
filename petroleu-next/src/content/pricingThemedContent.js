/**
 * Source of truth: pricing-themed.html — do not change wording or prices.
 */
export const pricingThemed = {
  hero: {
    title: 'Stop the leaks. Petroleu pays for itself.',
    subtitle:
      'Most pumps quietly lose thousands of rupees every month to dip variance, uncollected credit, nozzle mismatch and staff pilferage. Petroleu shows you where every litre and every rupee goes, every day.',
    urdu: '"Har litre ka hisaab, har rupay ki hifazat."',
    primaryCta: 'Book a Guided Demo',
    secondaryCta: 'Call 0325 7865000',
    phoneHref: 'tel:+923257865000',
    trust: [
      'Guided 30-day pilot: PKR 15,000, adjusted against your plan',
      'Money-back guarantee',
      'Free setup & data migration on annual plans',
    ],
  },
  leaks: {
    title: 'Where is your pump losing money?',
    subtitle: 'Small daily gaps become big monthly losses. Petroleu closes them.',
    items: [
      {
        icon: '🛢️',
        title: 'Dip variance',
        body: "Dips that don't match book stock. Petroleu tracks dip gain/loss every shift.",
      },
      {
        icon: '💳',
        title: 'Credit leaks',
        body: 'Customers billed late or never. Monthly credit bills go out on WhatsApp.',
      },
      {
        icon: '⛽',
        title: 'Nozzle mismatch',
        body: 'Meter readings vs. cash collected, reconciled shift by shift, live with dispenser integration.',
      },
      {
        icon: '👥',
        title: 'Staff pilferage',
        body: "Every sale, advance and expense on record, so shortages can't hide.",
      },
    ],
    roiPrefix: 'The maths is simple:',
    roiBody:
      ' stop even one tanker-load of variance or one bad credit account a year and Petroleu has paid for itself many times over. In your demo, our consultant works out your own leakage estimate from your daily sales.',
  },
  plans: {
    title: 'Simple plans. Real control.',
    subtitleBefore: 'Pay yearly: ',
    subtitleBold: '12 months for the price of 10',
    subtitleAfter: ', plus free setup and data migration.',
    yearlyBadge: '2 months free',
    items: [
      {
        id: 'lite',
        name: 'Lite',
        forWhom: 'For a single station getting started',
        monthly: 'PKR 1,999',
        yearly: 'PKR 19,990',
        yearlySave: 'Save PKR 3,998 a year',
        features: [
          '1 user account',
          'Purchase: fuel & lubricants',
          'Nozzle, bulk, credit & card sales',
          'Tank stock, dip gain/loss, lube stock',
          'Ledgers, cash book, P&L, balance sheet',
        ],
        cta: 'Start with a Guided Pilot',
        ctaHref: '#pilot',
        ctaVariant: 'outline',
        popular: false,
      },
      {
        id: 'professional',
        name: 'Professional',
        forWhom: 'For owners & accountants who want full control',
        monthly: 'PKR 3,999',
        yearly: 'PKR 39,990',
        yearlySave: 'Save PKR 7,998 a year',
        features: [
          { text: 'Everything in Lite, plus:', heading: true },
          'Up to 5 user accounts',
          'Credit aging reports',
          'Payroll: attendance, advances, loans, overtime, salary slips',
          'WhatsApp messages',
          'AI reporting & business analysis',
        ],
        cta: 'Start with a Guided Pilot',
        ctaHref: '#pilot',
        ctaVariant: 'primary',
        popular: true,
      },
      {
        id: 'automation',
        name: 'Automation Station',
        forWhom: 'Live monitoring, no guesswork',
        monthly: 'PKR 9,999',
        yearly: 'PKR 99,990',
        yearlySave: 'Save PKR 19,998 a year',
        features: [
          { text: 'Everything in Professional, plus:', heading: true },
          'Live nozzle sales with dispenser integration',
          'Live tank stock with ATG',
          'Monthly credit bills printed & sent on WhatsApp',
        ],
        hardwareNote:
          'Works with your installed ATG & dispenser controllers, no new hardware needed.',
        hardwareExtra:
          'New hardware, if needed: ATG from PKR 250,000/tank · PTS controller from PKR 300,000 · installments available.',
        cta: 'Get an Automation Quote',
        ctaHref: '#demo',
        ctaVariant: 'outline',
        popular: false,
      },
      {
        id: 'multi',
        name: 'Multi-Station / Dealer',
        forWhom: 'For owners & dealers with 3+ stations',
        customPrice: 'Custom',
        customNote: '25% off per station',
        customNoteSuffix: ' from 3 stations',
        features: [
          'Any plan level across all stations',
          'Consolidated reports across sites',
          'Dedicated account consultant',
        ],
        cta: 'Call for Dealer Pricing',
        ctaHref: 'tel:+923257865000',
        ctaVariant: 'outline',
        popular: false,
        noBillingToggle: true,
      },
    ],
  },
  pilot: {
    title: 'No empty trial logins. A real start on your real pump.',
    items: [
      {
        label: 'Pilot fee:',
        body: ' PKR 15,000 for 30 days, a down payment adjusted against your first year/plan when you sign up. Refundable if your agreed requirements are not met.',
      },
      {
        label: 'Run by a Petroleu consultant',
        body: ' on your own tanks, nozzles, rates & opening balances',
      },
      {
        label: 'Fixed onboarding:',
        body: ' 2 training sessions for your manager & staff',
      },
      {
        label: 'Money-back guarantee:',
        body: " we agree your requirements in writing upfront. If Petroleu doesn't fulfil them, full refund.",
      },
      {
        label: 'Seamless switch:',
        body: ' your data carries over, and the PKR 15,000 is deducted from your first plan payment',
      },
    ],
    badgeEyebrow: 'Guided',
    badgeTitle: '30-Day Pilot',
    badgeBody:
      "PKR 15,000 down payment, adjusted against your plan · Consultant-led setup · 2 training sessions · Full refund if your agreed requirements aren't met",
    badgeCta: 'Reserve My Pilot',
  },
  why: {
    title: "Why Petroleu: what others can't copy",
    subtitle: 'Screens are easy to imitate. Integration, support and pump expertise are not.',
    items: [
      {
        icon: '🔌',
        title: 'Real hardware integration',
        body: 'Dispensers and ATG connected live, including equipment you already have installed.',
      },
      {
        icon: '🇵🇰',
        title: 'Local support team',
        body: 'Consultants who know OMC procedures, dips and daily closing. On call and on WhatsApp.',
      },
      {
        icon: '🤖',
        title: 'AI reports on pump data',
        body: 'Flags variance and unusual sales before they become losses.',
      },
      {
        icon: '📲',
        title: 'WhatsApp billing',
        body: "Credit bills reach customers' phones automatically. Get paid faster.",
      },
    ],
    attribution: 'Built by Digitalsofts (Pvt) Ltd, an AI and automation company.',
  },
  trust: {
    title: 'Trusted by stations across Pakistan',
    stats: [
      {
        value: '4.8★',
        label: 'average from 285 Google reviews of Digitalsofts',
      },
      {
        value: '1,000+',
        label: 'businesses served by Digitalsofts since 2004',
      },
      {
        value: 'Since 2005',
        label: 'our longest-running petrol pump customer has been with us for over 20 years',
      },
    ],
    reviews: [
      {
        quote:
          '"Monthly reporting that used to take a full week now finishes in one day, and daily work that took three hours is done in just 30 minutes."',
        name: 'Awais Qasim',
        meta: '★★★★★ Google review',
      },
      {
        quote:
          '"I have purchased the software for my 3 sites from this company. Filling Station software is very easy to use and specially perfect for accuracy of inventory and profit statements."',
        name: 'Wali Fuels',
        meta: '★★★★★ Google review',
      },
      {
        quote:
          '"We are using the software for last 8 years and fully satisfied for software and services. Highly recommended."',
        name: 'Waqas Rana',
        meta: '★★★★★ Google review',
      },
    ],
    omcLogos: [
      { name: 'PSO', src: '/media/omc/pso.webp', fallback: '/media/omc/pso.png' },
      { name: 'GO', src: '/media/omc/go.webp', fallback: '/media/omc/go.png' },
      { name: 'Shell', src: '/media/omc/shell.webp', fallback: '/media/omc/shell.png' },
      { name: 'TOTAL', src: '/media/omc/total.webp', fallback: '/media/omc/total.png' },
    ],
  },
  demo: {
    title: 'Book your guided demo',
    subtitle: "Tell us about your pump and we'll show Petroleu on screens that fit your station.",
    omcOptions: ['PSO', 'Shell', 'TotalEnergies Parco', 'Attock', 'GO', 'Hascol', 'Other'],
    stationOptions: ['1', '2', '3–5', '6+'],
    planOptions: ['Lite', 'Professional', 'Automation Station', 'Multi-Station / Dealer'],
    submit: 'Request My Demo',
    noteBefore: 'Our consultant confirms your details on a short WhatsApp call, then gives you a live walkthrough. Want to look around first? Ask for a ',
    noteSandbox: 'short sandbox demo',
    noteAfter: ' (sample data, time-limited access). Or call ',
    phone: '0325 7865000',
    email: 'sales@petroleu.com',
  },
  faq: {
    title: 'Pricing questions',
    items: [
      {
        question: "Why don't you offer a free trial?",
        answer:
          'A free trial leaves you alone with empty software. Petroleu works best when it\'s set up on your own tanks, nozzles and customers. Our guided pilot gives you that, with a consultant and a money-back guarantee, so you see real results on your real pump.',
        open: true,
      },
      {
        question: 'What does the 30-day pilot include?',
        answer:
          'Full setup by a Petroleu consultant, entry of your opening balances, 2 training sessions and 30 days of use, for PKR 15,000. We agree your requirements upfront, in writing. The fee works as a down payment, adjusted against your first year/plan when you sign up.',
      },
      {
        question: 'Do I lose the pilot fee if I continue?',
        answer:
          'No. The PKR 15,000 is treated as a down payment and adjusted against your first year/plan.',
      },
      {
        question: "What if I'm not happy?",
        answer:
          "At pilot start we agree your requirements in writing. If Petroleu doesn't fulfil them, we refund the full PKR 15,000.",
      },
      {
        question: 'Is automation hardware included?',
        answer:
          'Already have ATG or dispenser (PTS) controllers? Petroleu integrates with them, no new hardware needed. New equipment, if required: ATG from PKR 250,000 per tank, PTS controller from PKR 300,000. Installments available.',
      },
      {
        question: 'Can I upgrade later?',
        answer: 'Yes, at any time. Your data stays and our team handles the move.',
      },
      {
        question: 'I have several stations. What do I pay?',
        answer:
          'The Multi-Station / Dealer plan gives a 25% per-station discount from 3 stations with consolidated reports. Call for a custom quote.',
      },
      {
        question: 'Is yearly billing cheaper?',
        answer: 'Yes. Pay for 10 months, get 12, plus free setup and data migration.',
      },
    ],
  },
  cta: {
    title: "Every day without control is money lost. Let's find yours.",
    urdu: '"Nuqsaan rokiye, munafa barhaiye."',
    button: 'Book a Guided Demo',
  },
}
