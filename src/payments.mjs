export const apps = {
  phonepe: "PhonePe",
  gpay: "Google Pay",
  choose: "Choose each time",
};
export function indianPhone(value) {
  const digits = value
    .trim()
    .replace(/[ ()-]/g, "")
    .replace(/^(?:\+91|91|0)(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(digits))
    throw Error("Enter a 10-digit Indian mobile number.");
  return digits;
}
// NCERT CIET, Protecting Privacy in Cyberspace (2021), Delhi Police advisory.
// These are historical warnings. They do not identify a current owner.
export const historical = [
  "pmcares@pnb",
  "pmcares@hdfcbank",
  "pmcare@yesbank",
  "pmcare@ybl",
  "pmcare@upi",
  "pmcare@sbi",
  "pmcares@icici",
];
export const demo = "blocked@finnexusdemo";
export const checks = [demo, "test@upi", "scam@upi", ...historical].map(
  (id) => ({ id }),
);
