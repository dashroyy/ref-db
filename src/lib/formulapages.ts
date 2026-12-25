// The list of the formulas at the build: the text of all pages, and one list for the finder, its data and the search.
import { formulaList } from './formulalist';

const files = import.meta.glob<string>('/src/content/docs/**/*.{md,mdx}', { query: '?raw', import: 'default', eager: true });
export const FORMULA_LIST = formulaList(new Map(Object.entries(files).map(([f, text]) => [f.replace('/src/content/docs/', '').replace(/\.mdx?$/, ''), text])));
