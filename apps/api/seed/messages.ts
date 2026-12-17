/** Sample messages for the admin inbox (plan v3 §16.3). Invented people and text. */
export interface SeedMessage {
  topic: "general" | "order" | "wholesale" | "gift-basket" | "feedback";
  name: string;
  phone?: string;
  email?: string;
  body: string;
  status?: "new" | "read" | "archived";
}

export const messages: SeedMessage[] = [
  {
    topic: "general",
    name: "Test Customer One",
    phone: "+94770000001",
    body: "Do you deliver on Sunday mornings?",
  },
  {
    topic: "gift-basket",
    name: "Test Customer Two",
    email: "two@example.test",
    body: "I need a birthday basket for Saturday, around LKR 8,000.",
  },
  {
    topic: "wholesale",
    name: "Test Hotel",
    phone: "+94770000003",
    body: "We are a small hotel and need 10 kg of papaya each week.",
    status: "read",
  },
  {
    topic: "order",
    name: "Test Customer Four",
    phone: "+94770000004",
    body: "Can I change the delivery time of my order to the afternoon?",
  },
  {
    topic: "feedback",
    name: "Test Customer Five",
    email: "five@example.test",
    body: "The rambutan last week was excellent, thank you!",
    status: "archived",
  },
  {
    topic: "general",
    name: "Test Customer Six",
    phone: "+94770000006",
    body: "Will you have mangosteen again next month?",
  },
];
