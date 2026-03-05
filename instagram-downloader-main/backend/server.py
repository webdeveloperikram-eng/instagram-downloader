from fastapi import FastAPI, APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import io
import re
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# RapidAPI configuration
RAPIDAPI_KEY = os.environ.get('RAPIDAPI_KEY', '')
RAPIDAPI_HOST_DOWNLOADER = 'instagram-reels-downloader-api.p.rapidapi.com'
RAPIDAPI_HOST_SCRAPER = 'instagram-scraper21.p.rapidapi.com'

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# Models
class VideoInfo(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str
    title: str
    thumbnail: Optional[str] = None
    duration: Optional[float] = None
    url: str
    video_url: Optional[str] = None
    uploader: Optional[str] = None
    username: Optional[str] = None
    view_count: Optional[int] = None
    like_count: Optional[int] = None


class FetchRequest(BaseModel):
    url: str


class FetchByUsernameRequest(BaseModel):
    username: str


class FetchResponse(BaseModel):
    success: bool
    videos: List[VideoInfo] = []
    message: Optional[str] = None


class DownloadRequest(BaseModel):
    video_url: str
    original_url: Optional[str] = None


def extract_shortcode(url: str) -> Optional[str]:
    """Extract shortcode from Instagram URL"""
    patterns = [
        r'instagram\.com/(?:p|reel|reels|tv)/([A-Za-z0-9_-]+)',
        r'instagram\.com/[^/]+/(?:p|reel)/([A-Za-z0-9_-]+)',
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None


def is_valid_instagram_url(url: str) -> bool:
    """Check if URL is a valid Instagram URL"""
    instagram_patterns = [
        r'https?://(www\.)?instagram\.com/p/[\w-]+',
        r'https?://(www\.)?instagram\.com/reel/[\w-]+',
        r'https?://(www\.)?instagram\.com/reels/[\w-]+',
        r'https?://(www\.)?instagram\.com/tv/[\w-]+',
        r'https?://(www\.)?instagram\.com/[\w.]+/reel/[\w-]+',
    ]
    for pattern in instagram_patterns:
        if re.match(pattern, url):
            return True
    return False


def clean_url(url: str) -> str:
    """Clean Instagram URL - remove query params"""
    match = re.match(r'(https?://(?:www\.)?instagram\.com/(?:p|reel|reels|tv)/[A-Za-z0-9_-]+)', url)
    if match:
        return match.group(1) + '/'
    return url


async def fetch_single_video(url: str) -> Optional[dict]:
    """Fetch single video info via RapidAPI Downloader"""
    if not RAPIDAPI_KEY:
        logger.error("RAPIDAPI_KEY not configured")
        return None
    
    try:
        clean = clean_url(url)
        api_url = f"https://{RAPIDAPI_HOST_DOWNLOADER}/download"
        
        headers = {
            'x-rapidapi-host': RAPIDAPI_HOST_DOWNLOADER,
            'x-rapidapi-key': RAPIDAPI_KEY,
        }
        
        params = {'url': clean}
        
        logger.info(f"Fetching single video: {clean}")
        
        async with httpx.AsyncClient(timeout=30.0) as http_client:
            response = await http_client.get(api_url, headers=headers, params=params)
            
            logger.info(f"Downloader API response: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                
                if data.get('success') and data.get('data'):
                    video_data = data['data']
                    
                    download_url = video_data.get('download_url') or video_data.get('video_url')
                    if not download_url and 'medias' in video_data:
                        for media in video_data.get('medias', []):
                            if media.get('type') == 'video':
                                download_url = media.get('url')
                                break
                    
                    owner = video_data.get('owner', {})
                    
                    return {
                        'id': video_data.get('shortcode', extract_shortcode(url)),
                        'title': video_data.get('title', 'Instagram Video')[:200],
                        'thumbnail': video_data.get('thumbnail'),
                        'video_url': download_url,
                        'duration': video_data.get('duration'),
                        'uploader': owner.get('full_name') or owner.get('username'),
                        'username': owner.get('username'),
                        'view_count': video_data.get('view_count'),
                        'like_count': video_data.get('like_count'),
                        'url': url,
                    }
                    
    except Exception as e:
        logger.error(f"Single video fetch error: {e}")
    
    return None


async def fetch_user_reels(username: str) -> List[dict]:
    """Fetch user's reels via RapidAPI Scraper21"""
    if not RAPIDAPI_KEY:
        logger.error("RAPIDAPI_KEY not configured")
        return []
    
    videos = []
    
    try:
        clean_username = username.lstrip('@').strip()
        api_url = f"https://{RAPIDAPI_HOST_SCRAPER}/api/v1/reels"
        
        headers = {
            'x-rapidapi-host': RAPIDAPI_HOST_SCRAPER,
            'x-rapidapi-key': RAPIDAPI_KEY,
        }
        
        params = {'id_or_username': clean_username}
        
        logger.info(f"Fetching reels for user: {clean_username}")
        
        async with httpx.AsyncClient(timeout=30.0) as http_client:
            response = await http_client.get(api_url, headers=headers, params=params)
            
            logger.info(f"Scraper API response: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                
                if data.get('status') == 'ok' and data.get('data'):
                    posts = data['data'].get('posts', [])
                    logger.info(f"Found {len(posts)} reels")
                    
                    # Process each reel - get video URL from downloader API
                    # Limit to 6 videos to avoid timeout
                    for post in posts[:6]:
                        code = post.get('code')
                        link = post.get('link') or f'https://www.instagram.com/reel/{code}/'
                        
                        # Get thumbnail
                        thumbnail = None
                        img_versions = post.get('image_versions2', {}).get('candidates', [])
                        if img_versions:
                            thumbnail = img_versions[0].get('url')
                        
                        # Get video URL from downloader API
                        video_data = await fetch_single_video(link)
                        video_url = video_data.get('video_url') if video_data else None
                        title = video_data.get('title', 'Instagram Reel') if video_data else 'Instagram Reel'
                        
                        video_info = {
                            'id': code,
                            'title': title[:200],
                            'thumbnail': thumbnail or (video_data.get('thumbnail') if video_data else None),
                            'video_url': video_url,
                            'url': link,
                            'username': clean_username,
                            'view_count': post.get('play_count') or post.get('view_count'),
                            'like_count': post.get('like_count'),
                        }
                        
                        videos.append(video_info)
                        
            elif response.status_code == 429:
                logger.error("Rate limit exceeded for scraper API")
            else:
                logger.error(f"Scraper API error: {response.text[:200]}")
                
    except Exception as e:
        logger.error(f"User reels fetch error: {e}")
    
    return videos


@api_router.get("/")
async def root():
    return {"message": "Instagram Downloader API", "status": "ok"}


@api_router.post("/instagram/fetch", response_model=FetchResponse)
async def fetch_video(request: FetchRequest):
    """Fetch single video from Instagram URL"""
    url = request.url.strip()
    
    if not url:
        raise HTTPException(status_code=400, detail="URL is required")
    
    if not is_valid_instagram_url(url):
        raise HTTPException(
            status_code=400, 
            detail="Invalid Instagram URL. Please provide a valid Instagram post, reel, or video URL."
        )
    
    try:
        result = await fetch_single_video(url)
        
        if not result or not result.get('video_url'):
            return FetchResponse(
                success=False,
                message="Could not fetch video. The video may be private or unavailable."
            )
        
        video = VideoInfo(
            id=result.get('id', str(uuid.uuid4())),
            title=result.get('title', 'Instagram Video'),
            thumbnail=result.get('thumbnail'),
            duration=result.get('duration'),
            url=url,
            video_url=result.get('video_url'),
            uploader=result.get('uploader'),
            username=result.get('username'),
            view_count=result.get('view_count'),
            like_count=result.get('like_count'),
        )
        
        await db.downloads.insert_one({
            'id': str(uuid.uuid4()),
            'video_id': video.id,
            'url': url,
            'username': video.username,
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'action': 'fetch_single'
        })
        
        return FetchResponse(
            success=True,
            videos=[video],
            message="Video fetched successfully"
        )
        
    except Exception as e:
        logger.error(f"Error fetching video: {str(e)}")
        return FetchResponse(
            success=False,
            message=f"Error fetching video: {str(e)}"
        )


@api_router.post("/instagram/fetch-by-username", response_model=FetchResponse)
async def fetch_by_username(request: FetchByUsernameRequest):
    """Fetch reels from a user's profile"""
    username = request.username.strip().lstrip('@')
    
    if not username:
        raise HTTPException(status_code=400, detail="Username is required")
    
    if not re.match(r'^[a-zA-Z0-9_.]+$', username):
        raise HTTPException(status_code=400, detail="Invalid username format")
    
    try:
        videos = await fetch_user_reels(username)
        
        if not videos:
            return FetchResponse(
                success=False,
                message=f"Could not fetch videos from @{username}. The profile may be private, have no reels, or the API rate limit was reached."
            )
        
        video_infos = [
            VideoInfo(
                id=v.get('id', str(uuid.uuid4())),
                title=v.get('title', 'Instagram Reel'),
                thumbnail=v.get('thumbnail'),
                duration=v.get('duration'),
                url=v.get('url', ''),
                video_url=v.get('video_url'),
                uploader=v.get('uploader', username),
                username=v.get('username', username),
                view_count=v.get('view_count'),
                like_count=v.get('like_count'),
            )
            for v in videos
        ]
        
        await db.downloads.insert_one({
            'id': str(uuid.uuid4()),
            'username': username,
            'video_count': len(videos),
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'action': 'fetch_by_username'
        })
        
        return FetchResponse(
            success=True,
            videos=video_infos,
            message=f"Found {len(video_infos)} reels from @{username}"
        )
        
    except Exception as e:
        logger.error(f"Error fetching user videos: {str(e)}")
        return FetchResponse(
            success=False,
            message=f"Error fetching videos: {str(e)}"
        )


@api_router.post("/instagram/download")
async def download_video(request: DownloadRequest):
    """Download video and return as stream"""
    video_url = request.video_url.strip()
    
    if not video_url:
        raise HTTPException(status_code=400, detail="Video URL is required")
    
    try:
        logger.info(f"Downloading video...")
        
        async with httpx.AsyncClient(timeout=60.0) as http_client:
            response = await http_client.get(
                video_url,
                headers={
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Referer': 'https://www.instagram.com/',
                },
                follow_redirects=True
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=500, detail="Failed to download video")
            
            video_data = response.content
        
        await db.downloads.insert_one({
            'id': str(uuid.uuid4()),
            'original_url': request.original_url,
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'action': 'download'
        })
        
        return StreamingResponse(
            io.BytesIO(video_data),
            media_type='video/mp4',
            headers={
                'Content-Disposition': 'attachment; filename="instagram_video.mp4"',
                'Content-Length': str(len(video_data))
            }
        )
        
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Download timed out. Please try again.")
    except Exception as e:
        logger.error(f"Error downloading video: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error downloading video: {str(e)}")


@api_router.get("/instagram/stats")
async def get_stats():
    """Get download statistics"""
    total_single = await db.downloads.count_documents({'action': 'fetch_single'})
    total_username = await db.downloads.count_documents({'action': 'fetch_by_username'})
    total_downloads = await db.downloads.count_documents({'action': 'download'})
    
    return {
        'total_single_fetches': total_single,
        'total_username_fetches': total_username,
        'total_downloads': total_downloads
    }


# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
