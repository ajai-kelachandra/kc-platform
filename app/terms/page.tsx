import type { Metadata } from "next"
import { LegalPage } from "@/components/legal-page"

export const metadata: Metadata = {
  title: "Terms of use | KC and CO",
  description: "The terms for restaurants and guests using KC and CO table ordering.",
}

const SECTIONS = [
  {
    title: "The service",
    points: [
      "KC and CO provides menu, table ordering and kitchen screen software to restaurants.",
      "The restaurant, not KC and CO, prepares and serves the food and is the seller to its guests.",
      "By using the service you agree to these terms.",
    ],
  },
  {
    title: "Guests ordering from a table",
    points: [
      "Order only from the table you are sitting at. An order sent to the kitchen may be prepared and charged to your table.",
      "To change or cancel an order, ask the restaurant staff.",
      "Prices, taxes, service charge and availability are set by the restaurant. You pay the restaurant directly.",
      "Tell the staff about any allergy or dietary need. Do not rely on the menu or an order note alone.",
    ],
  },
  {
    title: "Restaurants",
    points: [
      "Your account is for your own restaurant and the people you add to it. Keep passwords private and remove staff who leave.",
      "You are responsible for your menu, prices, taxes, pictures and offers being accurate and lawful.",
      "You may only upload pictures you have the right to use.",
      "Your plan sets limits such as the number of tables and staff.",
      "A restaurant account can be suspended for unpaid fees or misuse.",
    ],
  },
  {
    title: "Fair use",
    points: [
      "Do not send false or repeated orders, try to reach another restaurant’s data, or disrupt the service.",
    ],
  },
  {
    title: "Availability and changes",
    points: [
      "The service needs an internet connection and may be interrupted. Keep a way to take orders by hand.",
      "These terms may change. The date above shows the latest version.",
    ],
  },
]

export default function TermsPage() {
  return <LegalPage title="Terms of use" sections={SECTIONS} />
}
