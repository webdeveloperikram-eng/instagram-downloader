/**
 * POST /api/instagram/download
 * Proxy-download a video and return it as a streaming attachment.
 * Uses Node.js streaming to avoid Vercel's 4.5MB body limit.
 */
const { handleCors } = require('../_lib/cors');
const { insertDownload } = require('../_lib/db');

function uuid() {
    return crypto.randomUUID();
}

module.exports = async function handler(req, res) {
    if (handleCors(req, res)) return;

    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, message: 'Method not allowed' });
    }

    const { video_url, original_url } = req.body || {};

    if (!video_url || !video_url.trim()) {
        return res.status(400).json({ success: false, message: 'video_url is required' });
    }

    try {
        const upstream = await fetch(video_url.trim(), {
            headers: {
                'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                Referer: 'https://www.instagram.com/',
            },
            redirect: 'follow',
        });

        if (!upstream.ok) {
            return res
                .status(502)
                .json({ success: false, message: 'Failed to fetch video from upstream' });
        }

        // Forward relevant headers
        const contentType = upstream.headers.get('content-type') || 'video/mp4';
        const contentLength = upstream.headers.get('content-length');

        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', 'attachment; filename="instagram_video.mp4"');
        if (contentLength) {
            res.setHeader('Content-Length', contentLength);
        }

        // Stream the response body directly — avoids buffering the entire file
        const { Readable } = require('stream');
        const nodeReadable = Readable.fromWeb(upstream.body);
        nodeReadable.pipe(res);

        // Log to InsForge DB (non-blocking, after streaming starts)
        nodeReadable.on('end', () => {
            insertDownload({
                id: uuid(),
                original_url: original_url || null,
                timestamp: new Date().toISOString(),
                action: 'download',
            });
        });

        nodeReadable.on('error', (err) => {
            console.error('Stream error:', err.message);
        });
    } catch (e) {
        console.error('Error in /api/instagram/download:', e);
        if (!res.headersSent) {
            return res
                .status(504)
                .json({ success: false, message: `Download error: ${e.message}` });
        }
    }
};
