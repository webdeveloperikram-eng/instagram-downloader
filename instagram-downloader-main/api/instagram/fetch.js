/**
 * POST /api/instagram/fetch
 * Fetch a single Instagram video by URL.
 */
const { handleCors } = require('../_lib/cors');
const { isValidInstagramUrl, fetchSingleVideo } = require('../_lib/rapidapi');
const { insertDownload } = require('../_lib/db');
const { v4: uuidv4 } = require('crypto');

function uuid() {
    // Use crypto.randomUUID() available in Node 18+
    return crypto.randomUUID();
}

module.exports = async function handler(req, res) {
    if (handleCors(req, res)) return;

    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, message: 'Method not allowed' });
    }

    const { url } = req.body || {};

    if (!url || !url.trim()) {
        return res.status(400).json({ success: false, message: 'URL is required' });
    }

    const trimmedUrl = url.trim();

    if (!isValidInstagramUrl(trimmedUrl)) {
        return res.status(400).json({
            success: false,
            message:
                'Invalid Instagram URL. Please provide a valid Instagram post, reel, or video URL.',
        });
    }

    try {
        const result = await fetchSingleVideo(trimmedUrl);

        if (!result || !result.video_url) {
            return res.status(200).json({
                success: false,
                message: 'Could not fetch video. The video may be private or unavailable.',
                videos: [],
            });
        }

        const video = {
            id: result.id || uuid(),
            title: result.title || 'Instagram Video',
            thumbnail: result.thumbnail,
            duration: result.duration,
            url: trimmedUrl,
            video_url: result.video_url,
            uploader: result.uploader,
            username: result.username,
            view_count: result.view_count,
            like_count: result.like_count,
        };

        // Log to InsForge DB (non-blocking)
        insertDownload({
            id: uuid(),
            video_id: video.id,
            url: trimmedUrl,
            username: video.username,
            timestamp: new Date().toISOString(),
            action: 'fetch_single',
        });

        return res.status(200).json({
            success: true,
            videos: [video],
            message: 'Video fetched successfully',
        });
    } catch (e) {
        console.error('Error in /api/instagram/fetch:', e);
        return res.status(200).json({
            success: false,
            message: `Error fetching video: ${e.message}`,
            videos: [],
        });
    }
};
