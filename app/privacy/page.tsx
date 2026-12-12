import type { Metadata } from "next"
import { LegalPage } from "@/components/legal-page"

export const metadata: Metadata = {
  title: "Privacy policy | KC and CO",
  description: "What KC and CO table ordering stores about guests and restaurant staff.",
}

// Describes what the app does today. Update this page whenever that changes.
const SECTIONS = [
  {
    title: "Guests ordering from a table",
    points: [
      "You do not need an account, and we do not ask for your name, phone number or email.",
      "When you place an order, we store the dishes, any notes you write, the table, the amounts and the time.",
      "Everyone using the same table code can see that table’s orders while the table is open.",
      "Please do not write personal or health details in a note beyond what the kitchen needs.",
      "No payment details are collected here. You pay the restaurant directly.",
    ],
  },
  {
    title: "Restaurant owners and staff",
    points: [
      "We store your email address, your role and your restaurant’s details, including its menu, tables and orders.",
      "Passwords are handled by our sign-in provider and are not visible to us or to your restaurant.",
    ],
  },
  {
    title: "What is kept on your device",
    points: [
      "Your unsent basket is saved in your browser so a refresh does not lose it. It is ignored after 3 hours.",
      "Staff who sign in get a sign-in cookie, and their screen choices such as sound and menu width are remembered.",
      "We do not use advertising or tracking cookies.",
    ],
  },
  {
    title: "Who else handles the data",
    points: [
      "The restaurant you order from sees your order.",
      "Supabase provides our database, sign-in and picture storage.",
      "Fonts are loaded from Google, which receives your IP address when your browser fetches them.",
      "We do not sell data.",
    ],
  },
  {
    title: "Questions or deletion",
    points: [
      "Guests can ask the restaurant they ordered from. Restaurant staff can ask their restaurant owner or KC and CO support.",
    ],
  },
]

export default function PrivacyPage() {
  return <LegalPage title="Privacy policy" sections={SECTIONS} />
}
