// The O-ring tables: a static file (/oring-tables.json) that the reference browser fetches when it opens.
import { ORING_TABLES } from '../lib/oringtables';

export const GET = () => new Response(JSON.stringify(ORING_TABLES), { headers: { 'Content-Type': 'application/json' } });
