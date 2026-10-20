import { pkPricingCostFaqAnswer } from '../config/pricingSource'

/**
 * Static PK pricing FAQs. Cost answer is derived from confirmed PK constants /
 * CMS market-pricing (runtime page prefers CMS FAQ rows, then interpolates).
 */
export const PRICING_FAQS = [
  {
    question: 'How much does petrol pump software cost in Pakistan?',
    answer: pkPricingCostFaqAnswer(),
    answerFromPricing: true,
  },
  {
    question: 'Can I upgrade my Petroleu plan later?',
    answer:
      'Yes. You can upgrade from Lite to Professional or Automation as your petrol pump grows. Our team helps you move to the right plan without losing your existing data.',
  },
  {
    question: 'Is there a demo before buying?',
    answer:
      'Yes. You can book a demo to see nozzle sales, tank stock, credit billing, reports, and automation features before choosing a plan.',
  },
  {
    question: 'Which plan is best for a single petrol pump?',
    answer:
      'Lite Version suits a single-location station with one user account. Professional Version is better if you need payroll, WhatsApp billing, and advanced accounting controls.',
  },
  {
    question: 'Which plan supports dispenser and ATG automation?',
    answer:
      'Automation Station Version includes live nozzle monitoring with dispenser integration and live tank stock monitoring with ATG, along with full sales, inventory, and accounts modules.',
  },
  {
    question: 'Do you provide setup and training?',
    answer:
      'Yes. Petroleu includes setup guidance and training so your team can start daily closing, dipping, credit billing, and reporting with confidence.',
  },
]
