/**
 * Shared RapidAPI helpers — mirrors the original Python server logic.
 */

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY || '';
const HOST_DOWNLOADER = 'instagram-reels-downloader-api.p.rapidapi.com';
const HOST_SCRAPER = 'instagram-scraper21.p.rapidapi.com';

/** Extract shortcode from an Instagram URL */
function extractShortcode(url) {
    const patterns = [
        /instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/,
        /instagram\.com\/[^/]+\/(?:p|reel)\/([A-Za-z0-9_-]+)/,
    ];
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

/** Validate that a URL points to an Instagram post/reel/video */
function isValidInstagramUrl(url) {
    const patterns = [
        /^https?:\/\/(www\.)?instagram\.com\/p\/[\w-]+/,
        /^https?:\/\/(www\.)?instagram\.com\/reel\/[\w-]+/,
        /^https?:\/\/(www\.)?instagram\.com\/reels\/[\w-]+/,
        /^https?:\/\/(www\.)?instagram\.com\/tv\/[\w-]+/,
        /^https?:\/\/(www\.)?instagram\.com\/[\w.]+\/reel\/[\w-]+/,
    ];
    return patterns.some((p) => p.test(url));
}

/** Strip query params from an Instagram URL */
function cleanUrl(url) {
    const match = url.match(
        /(https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel|reels|tv)\/[A-Za-z0-9_-]+)/
    );
    return match ? match[1] + '/' : url;
}

/**
 * Fetch a single video via RapidAPI Downloader.
 * Returns a normalized video object or null.
 */
async function fetchSingleVideo(url) {
    if (!RAPIDAPI_KEY) {
        console.error('RAPIDAPI_KEY not set');
        return null;
    }
    try {
        const clean = cleanUrl(url);
        const apiUrl = `https://${HOST_DOWNLOADER}/download?url=${encodeURIComponent(clean)}`;
        const res = await fetch(apiUrl, {
            headers: {
                'x-rapidapi-host': HOST_DOWNLOADER,
                'x-rapidapi-key': RAPIDAPI_KEY,
            },
        });

        if (!res.ok) return null;
        const data = await res.json();

        if (data.success && data.data) {
            const vd = data.data;
            let downloadUrl = vd.download_url || vd.video_url;
            if (!downloadUrl && Array.isArray(vd.medias)) {
                const vid = vd.medias.find((m) => m.type === 'video');
                if (vid) downloadUrl = vid.url;
            }
            const owner = vd.owner || {};
            return {
                id: vd.shortcode || extractShortcode(url),
                title: (vd.title || 'Instagram Video').slice(0, 200),
                thumbnail: vd.thumbnail || null,
                video_url: downloadUrl || null,
                duration: vd.duration || null,
                uploader: owner.full_name || owner.username || null,
                username: owner.username || null,
                view_count: vd.view_count || null,
                like_count: vd.like_count || null,
                url,
            };
        }
    } catch (e) {
        console.error('fetchSingleVideo error:', e.message);
    }
    return null;
}

/**
 * Fetch recent reels for an Instagram username via RapidAPI Scraper21.
 * Returns an array of normalized video objects.
 */
async function fetchUserReels(username) {
    if (!RAPIDAPI_KEY) {
        console.error('RAPIDAPI_KEY not set');
        return [];
    }
    const videos = [];
    try {
        const apiUrl = `https://${HOST_SCRAPER}/api/v1/reels?id_or_username=${encodeURIComponent(username)}`;
        const res = await fetch(apiUrl, {
            headers: {
                'x-rapidapi-host': HOST_SCRAPER,
                'x-rapidapi-key': RAPIDAPI_KEY,
            },
        });

        if (!res.ok) {
            console.error('Scraper API error:', res.status);
            return [];
        }
        const data = await res.json();

        if (data.status === 'ok' && data.data) {
            const posts = (data.data.posts || []).slice(0, 6);
            for (const post of posts) {
                const code = post.code;
                const link = post.link || `https://www.instagram.com/reel/${code}/`;
                const imgCandidates = post.image_versions2?.candidates || [];
                const thumbnail = imgCandidates[0]?.url || null;

                const videoData = await fetchSingleVideo(link);
                videos.push({
                    id: code,
                    title: ((videoData?.title) || 'Instagram Reel').slice(0, 200),
                    thumbnail: thumbnail || videoData?.thumbnail || null,
                    video_url: videoData?.video_url || null,
                    url: link,
                    username,
                    view_count: post.play_count || post.view_count || null,
                    like_count: post.like_count || null,
                });
            }
        }
    } catch (e) {
        console.error('fetchUserReels error:', e.message);
    }
    return videos;
}

module.exports = { isValidInstagramUrl, fetchSingleVideo, fetchUserReels };
