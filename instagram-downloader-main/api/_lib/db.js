/**
 * InsForge database client using PostgREST REST API.
 * Replaces the original MongoDB/motor dependency.
 */

const INSFORGE_URL = process.env.INSFORGE_BASE_URL || 'https://ba4aah4p.us-east.insforge.app';
const INSFORGE_KEY = process.env.INSFORGE_API_KEY || 'ik_92789fef752cff89c964d9cae08b7a85';

const BASE_HEADERS = {
    'apikey': INSFORGE_KEY,
    'Authorization': `Bearer ${INSFORGE_KEY}`,
    'Content-Type': 'application/json',
};

/**
 * Insert a download record into the `downloads` table.
 * Fails silently so it never blocks the main API response.
 */
async function insertDownload(record) {
    try {
        const res = await fetch(`${INSFORGE_URL}/rest/v1/downloads`, {
            method: 'POST',
            headers: { ...BASE_HEADERS, 'Prefer': 'return=minimal' },
            body: JSON.stringify([record]),
        });
        if (!res.ok) {
            const text = await res.text();
            console.error(`InsForge insert failed [${res.status}]:`, text);
        }
    } catch (e) {
        console.error('InsForge insertDownload error:', e.message);
    }
}

/**
 * Count records in `downloads` table by action type.
 * Uses the Prefer: count=exact header for efficient counting.
 */
async function countByAction(action) {
    try {
        const res = await fetch(
            `${INSFORGE_URL}/rest/v1/downloads?action=eq.${encodeURIComponent(action)}&select=id`,
            {
                headers: {
                    ...BASE_HEADERS,
                    'Prefer': 'count=exact',
                    'Range-Unit': 'items',
                    'Range': '0-0',
                },
            }
        );
        if (res.ok) {
            const contentRange = res.headers.get('content-range');
            if (contentRange) {
                const total = contentRange.split('/')[1];
                return parseInt(total, 10) || 0;
            }
        }
    } catch (e) {
        console.error(`InsForge countByAction(${action}) error:`, e.message);
    }
    return 0;
}

module.exports = { insertDownload, countByAction };
