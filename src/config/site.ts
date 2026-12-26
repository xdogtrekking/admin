/** Brand and contact. Do not hardcode these in components. Same shop details as website `src/config/site.ts`. */
const shopPhoneDigits = "919945555897";

export const siteConfig = {
  brand: {
    name: "XDog Trekking",
  },
  contact: {
    phoneDisplay: "+91 99455 55897",
    email: "hello@xdogtrekking.com",
    addressLines: ["XDog Trekking", "India"],
    whatsappE164: shopPhoneDigits,
  },
  /** Shop office hours. Delivery and pickup clocks are these IST times, not UTC. */
  officeHours: {
    open: "09:00",
    close: "22:00",
    timeZone: "Asia/Kolkata",
    label: "IST",
  },
} as const;
