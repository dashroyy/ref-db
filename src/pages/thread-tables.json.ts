// The thread and fastener tables: a static file (/thread-tables.json) that the reference browser fetches when it opens.
import { THREAD_TABLES } from '../lib/threadtables';

export const GET = () => new Response(JSON.stringify(THREAD_TABLES), { headers: { 'Content-Type': 'application/json' } });
