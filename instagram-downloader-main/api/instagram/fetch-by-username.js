/**
 * POST /api/instagram/fetch-by-username
 * Fetch recent reels from an Instagram user's profile.
 */
const { handleCors } = require('../_lib/cors');
const { fetchUserReels } = require('../_lib/rapidapi');
const { insertDownload } = require('../_lib/db');

function uuid() {
    return crypto.randomUUID();
}

module.exports = async function handler(req, res) {
    if (handleCors(req, res)) return;

    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, message: 'Method not allowed' });
    }

    const { username } = req.body || {};

    if (!username || !username.trim()) {
        return res.status(400).json({ success: false, message: 'Username is required' });
    }

    const cleanUsername = username.trim().replace(/^@/, '');

    if (!/^[a-zA-Z0-9_.]+$/.test(cleanUsername)) {
        return res.status(400).json({ success: false, message: 'Invalid username format' });
    }

    try {
        const videos = await fetchUserReels(cleanUsername);

        if (!videos || videos.length === 0) {
            return res.status(200).json({
                success: false,
                message: `Could not fetch videos from @${cleanUsername}. The profile may be private, have no reels, or the API rate limit was reached.`,
                videos: [],
            });
        }

        const videoInfos = videos.map((v) => ({
            id: v.id || uuid(),
            title: v.title || 'Instagram Reel',
            thumbnail: v.thumbnail,
            duration: v.duration || null,
            url: v.url || '',
            video_url: v.video_url,
            uploader: v.uploader || cleanUsername,
            username: v.username || cleanUsername,
            view_count: v.view_count,
            like_count: v.like_count,
        }));

        // Log to InsForge DB (non-blocking)
        insertDownload({
            id: uuid(),
            username: cleanUsername,
            video_count: videoInfos.length,
            timestamp: new Date().toISOString(),
            action: 'fetch_by_username',
        });

        return res.status(200).json({
            success: true,
            videos: videoInfos,
            message: `Found ${videoInfos.length} reels from @${cleanUsername}`,
        });
    } catch (e) {
        console.error('Error in /api/instagram/fetch-by-username:', e);
        return res.status(200).json({
            success: false,
            message: `Error fetching videos: ${e.message}`,
            videos: [],
        });
    }
};
