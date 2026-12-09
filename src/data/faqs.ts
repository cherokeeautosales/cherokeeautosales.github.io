// FAQ content. Homepage answers are the dealership's existing FAQ copy (lightly edited for clarity).
import type { Faq } from "../components/ui/FaqList.astro";

/** Strip tags so FAQPage structured data carries plain text. */
export const plain = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

export function faqSchema(faqs: Faq[], id?: string) {
  return {
    "@type": "FAQPage",
    ...(id ? { "@id": id } : {}),
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: plain(f.answer) },
    })),
  };
}

export const homeFaqs: Faq[] = [
  {
    question: "What is Buy Here Pay Here (BHPH) financing?",
    answer:
      'With <a href="/buy-here-pay-here">Buy Here Pay Here</a> financing you skip traditional lenders: Cherokee Auto Sales finances the vehicle in-house and you make your payments directly to us. That lets us offer flexible financing tailored to your situation.',
  },
  {
    question: "How do I get a car today?",
    answer:
      "You need a job that can be verified and must not be currently involved in a bankruptcy. Bring a state ID or driver's license, a pay stub, proof of residence and your down payment. With all of that, you can usually drive away in about an hour. Not sure what qualifies? Call us at (865) 687-7100 and we'll answer any question.",
  },
  {
    question: "How much can I be approved for?",
    answer:
      "We base it on your income and your other financial obligations. From that we set a payment schedule that fits your circumstances: weekly, bi-weekly or another plan. Unlike traditional dealerships and banks, we look at your current situation, not your past mistakes.",
  },
  {
    question: "How big a down payment do I need?",
    answer:
      "It depends on the price of the car. A larger down payment improves your chances of approval and pays the car off sooner. If you're not sure what you'll need or can afford, give us a call and we'll help you work it out.",
  },
  {
    question: "Can I take my vehicle home today?",
    answer:
      "Yes. In most cases you drive your chosen vehicle home the same day. We keep the process quick so you can start enjoying your car right away.",
  },
  {
    question: "Can you finance people with bad credit?",
    answer:
      "We provide financing options for applicants regardless of credit history. Our in-house process considers your complete application and documentation so we can make a decision that fits your needs.",
  },
  {
    question: "Do you require a credit check to finance a vehicle?",
    answer:
      "We may consider credit history, but our main focus is your ability to make payments and your current financial stability. We work with people from all credit backgrounds, including less-than-perfect credit.",
  },
  {
    question: "Will buying from Cherokee Auto Sales help re-establish my credit?",
    answer:
      "It can. We can help you establish or rebuild your credit as long as you keep to your payment schedule.",
  },
  {
    question: "Is there a service contract available on your vehicles?",
    answer:
      "A 12-month / 12,000-mile vehicle service contract is available for an additional fee on every vehicle we sell, plus two free oil changes on every vehicle. Ask our sales team for specific coverage and pricing details.",
  },
  {
    question: "What is your cancellation or refund policy?",
    answer: 'For questions about cancellations or refunds, call us at <a href="tel:+18656877100">(865) 687-7100</a>.',
  },
];
