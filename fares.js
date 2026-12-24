// Fictional fares per passenger, in dollars.
export const FARES = { moon: 250000, mars: 500000, europa: 1200000, titan: 2000000 }
export const formatFare = (n) => `$${n.toLocaleString('en-US')}`
