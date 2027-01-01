// A number box of an English browser drops a comma without a word: 12,5 becomes 125. Many readers write a comma for the decimal point, so the
// boxes take it as one (src/scripts/decimals.ts puts this on every page).

/** What goes into the box for a typed or pasted text, or null when the browser may have it as it is. One comma and no point is a decimal comma; 1,234.5 and 1,234,567 are thousands, and the browser reads those rightly. */
export const pointed = (text: string): string | null => (text.split(',').length === 2 && !text.includes('.') ? text.replace(',', '.') : null);

/** The note for a comma that may have been meant for thousands: three digits stand behind it, as in 1,000. Otherwise nothing, because the box shows the point. */
export const doubt = (value: string): string => (/^[-+]?[1-9]\d{0,2}\.\d{3}$/.test(value) ? `The comma is read as the decimal point: ${Number(value)}. For thousands, type ${value.replace('.', '')}.` : '');
