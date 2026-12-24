// The count of visits. GitHub Pages counts nothing, so each page tells GoatCounter (goatcounter.com) that it was opened: no cookies, and nothing that says who it was.
// `CODE` is the first part of the address of the site there: for example.goatcounter.com it is 'example'. While it is empty, nothing is counted and nothing is shown.
// The number is public only if "Allow adding visitor counts on your website" is on in the settings there.
export const CODE = '';
/** Only the real site counts: not a build on somebody's computer, and not a copy of a page. */
export const HOST = 'rocketengdatabase.com';
export const countUrl = `https://${CODE}.goatcounter.com/count`;
/** The visits of the last seven days, as JSON: { count: "1,234" }. It may be up to half an hour old. */
export const weekUrl = `https://${CODE}.goatcounter.com/counter/TOTAL.json?start=week`;
