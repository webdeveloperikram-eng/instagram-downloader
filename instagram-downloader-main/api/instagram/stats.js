/**
 * GET /api/instagram/stats
 * Returns download statistics from InsForge database.
 */
const { handleCors } = require('../_lib/cors');
const { countByAction } = require('../_lib/db');

module.exports = async function handler(req, res) {
    if (handleCors(req, res)) return;

    if (req.method !== 'GET') {
        return res.status(405).json({ message: 'Method not allowed' });
    }

    try {
        const [totalSingle, totalUsername, totalDownloads] = await Promise.all([
            countByAction('fetch_single'),
            countByAction('fetch_by_username'),
            countByAction('download'),
        ]);

        return res.status(200).json({
            total_single_fetches: totalSingle,
            total_username_fetches: totalUsername,
            total_downloads: totalDownloads,
        });
    } catch (e) {
        console.error('Error in /api/instagram/stats:', e);
        return res.status(500).json({ message: `Error fetching stats: ${e.message}` });
    }
};
