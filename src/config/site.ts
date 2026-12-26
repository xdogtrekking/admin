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
} as const;
