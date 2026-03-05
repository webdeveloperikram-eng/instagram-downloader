import { useState, useCallback } from "react";
import "@/App.css";
import axios from "axios";
import { Toaster, toast } from "sonner";
import { 
  Download, 
  Search, 
  Instagram, 
  Video, 
  Loader2, 
  AlertCircle,
  Play,
  X,
  Eye,
  Clock,
  Heart,
  User,
  Link2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Video Card Component
const VideoCard = ({ video, onDownload, isDownloading }) => {
  const [showPreview, setShowPreview] = useState(false);
  
  const formatDuration = (seconds) => {
    if (!seconds) return null;
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatCount = (count) => {
    if (!count) return null;
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  return (
    <>
      <div className="video-card group" data-testid={`video-card-${video.id}`}>
        <div className="relative">
          {video.thumbnail ? (
            <img 
              src={video.thumbnail} 
              alt={video.title}
              className="video-thumbnail"
              data-testid={`video-thumbnail-${video.id}`}
            />
          ) : (
            <div className="video-thumbnail flex items-center justify-center bg-zinc-800">
              <Video className="w-12 h-12 text-zinc-600" />
            </div>
          )}
          
          {video.duration && (
            <div className="absolute bottom-2 right-2 bg-black/80 px-2 py-1 rounded text-xs font-mono text-white flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatDuration(video.duration)}
            </div>
          )}
          
          <div className="video-overlay">
            <div className="flex gap-2">
              {video.video_url && (
                <Button
                  onClick={() => setShowPreview(true)}
                  className="flex-1 h-10 bg-zinc-800/90 hover:bg-zinc-700 text-white border border-zinc-700"
                  data-testid={`preview-btn-${video.id}`}
                >
                  <Play className="w-4 h-4 mr-2" />
                  Preview
                </Button>
              )}
              <Button
                onClick={() => onDownload(video)}
                disabled={isDownloading || !video.video_url}
                className="flex-1 h-10 bg-white hover:bg-zinc-200 text-black"
                data-testid={`download-btn-${video.id}`}
              >
                {isDownloading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
        
        <div className="video-info">
          <p className="video-title" title={video.title}>
            {video.title || 'Instagram Video'}
          </p>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            {video.username && (
              <span className="video-meta">@{video.username}</span>
            )}
            {video.view_count && (
              <span className="video-meta flex items-center gap-1">
                <Eye className="w-3 h-3" />
                {formatCount(video.view_count)}
              </span>
            )}
            {video.like_count && (
              <span className="video-meta flex items-center gap-1">
                <Heart className="w-3 h-3" />
                {formatCount(video.like_count)}
              </span>
            )}
          </div>
        </div>
      </div>
      
      {showPreview && video.video_url && (
        <div 
          className="video-modal"
          onClick={() => setShowPreview(false)}
          data-testid="video-preview-modal"
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowPreview(false)}
              className="absolute -top-12 right-0 text-white/70 hover:text-white"
              data-testid="close-preview-btn"
            >
              <X className="w-8 h-8" />
            </button>
            <video
              src={video.video_url}
              controls
              autoPlay
              className="video-player max-h-[80vh]"
              data-testid="video-player"
            />
          </div>
        </div>
      )}
    </>
  );
};

// Loading Skeleton
const LoadingSkeleton = () => (
  <div className="video-card" data-testid="loading-skeleton">
    <div className="skeleton video-thumbnail" />
    <div className="video-info">
      <div className="skeleton h-4 w-3/4 mb-2" />
      <div className="skeleton h-3 w-1/2" />
    </div>
  </div>
);

// Empty State
const EmptyState = () => (
  <div className="empty-state" data-testid="empty-state">
    <Video className="empty-icon" />
    <h3 className="empty-title">No videos yet</h3>
    <p className="empty-text">
      Paste a video URL or enter a username to get started
    </p>
  </div>
);

// Main App
function App() {
  const [url, setUrl] = useState("");
  const [username, setUsername] = useState("");
  const [videos, setVideos] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [activeTab, setActiveTab] = useState("single");

  const handleFetchSingle = useCallback(async () => {
    if (!url.trim()) {
      toast.error("Please enter an Instagram URL");
      return;
    }

    setIsLoading(true);
    setError(null);
    setVideos([]);

    try {
      const response = await axios.post(`${API}/instagram/fetch`, { url: url.trim() });
      
      if (response.data.success) {
        setVideos(response.data.videos);
        toast.success("Video fetched successfully!");
      } else {
        setError(response.data.message || "Failed to fetch video");
        toast.error(response.data.message || "Failed to fetch video");
      }
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.message || "An error occurred";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [url]);

  const handleFetchByUsername = useCallback(async () => {
    if (!username.trim()) {
      toast.error("Please enter a username");
      return;
    }

    setIsLoading(true);
    setError(null);
    setVideos([]);

    try {
      const response = await axios.post(`${API}/instagram/fetch-by-username`, { 
        username: username.trim().replace('@', '') 
      });
      
      if (response.data.success) {
        setVideos(response.data.videos);
        toast.success(response.data.message || "Videos fetched!");
      } else {
        setError(response.data.message || "Failed to fetch videos");
        toast.error(response.data.message || "Failed to fetch videos");
      }
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.message || "An error occurred";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [username]);

  const handleDownload = useCallback(async (video) => {
    if (!video.video_url) {
      toast.error("Video URL not available");
      return;
    }

    setDownloadingId(video.id);
    toast.info("Starting download...");

    try {
      const response = await axios.post(
        `${API}/instagram/download`,
        { video_url: video.video_url, original_url: video.url },
        { responseType: "blob" }
      );

      const blob = new Blob([response.data], { type: "video/mp4" });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `instagram_${video.id}.mp4`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      toast.success("Download complete!");
    } catch (err) {
      toast.error("Download failed. Please try again.");
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const handleKeyPress = useCallback((e, type) => {
    if (e.key === "Enter" && !isLoading) {
      if (type === 'single') {
        handleFetchSingle();
      } else {
        handleFetchByUsername();
      }
    }
  }, [handleFetchSingle, handleFetchByUsername, isLoading]);

  return (
    <div className="app-container">
      <div className="noise-overlay" aria-hidden="true" />
      
      <Toaster 
        position="bottom-right" 
        theme="dark"
        toastOptions={{
          style: {
            background: '#18181b',
            border: '1px solid #27272a',
            color: '#fafafa',
          },
        }}
      />

      {/* Header */}
      <header className="header" data-testid="app-header">
        <div className="header-content">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-zinc-800 rounded-lg">
              <Instagram className="w-6 h-6 text-white" />
            </div>
            <span className="font-semibold text-lg tracking-tight" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Instagram Downloader
            </span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className={`hero-section ${videos.length > 0 ? 'min-h-0 py-12' : ''}`}>
        <h1 className="hero-title" data-testid="hero-title">
          Instagram Downloader
        </h1>
        <p className="hero-subtitle" data-testid="hero-subtitle">
          Download videos and reels from any Instagram post or user profile easily.
        </p>

        {/* Input Section with Tabs */}
        <div className="input-section" data-testid="input-section">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 bg-zinc-900/50 border border-zinc-800 mb-6">
              <TabsTrigger 
                value="single" 
                className="data-[state=active]:bg-zinc-800 data-[state=active]:text-white"
                data-testid="tab-single"
              >
                <Link2 className="w-4 h-4 mr-2" />
                Single Video
              </TabsTrigger>
              <TabsTrigger 
                value="username" 
                className="data-[state=active]:bg-zinc-800 data-[state=active]:text-white"
                data-testid="tab-username"
              >
                <User className="w-4 h-4 mr-2" />
                By Username
              </TabsTrigger>
            </TabsList>

            <TabsContent value="single" className="mt-0">
              <div className="input-wrapper">
                <Input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyPress={(e) => handleKeyPress(e, 'single')}
                  placeholder="Paste Instagram video or reel URL..."
                  className="main-input h-16 bg-zinc-900/50 border-zinc-800 text-lg placeholder:text-zinc-600 focus:ring-2 focus:ring-zinc-700 focus:border-transparent"
                  data-testid="url-input"
                  disabled={isLoading}
                />
              </div>
              <p className="text-xs text-zinc-600 mt-2 text-center">
                Example: https://www.instagram.com/reel/ABC123/
              </p>
              <div className="flex justify-center mt-6">
                <Button
                  onClick={handleFetchSingle}
                  disabled={isLoading || !url.trim()}
                  className="primary-btn h-12 px-8"
                  data-testid="fetch-single-btn"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Fetching...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-5 h-5" />
                      <span>Fetch Video</span>
                    </>
                  )}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="username" className="mt-0">
              <div className="input-wrapper">
                <Input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyPress={(e) => handleKeyPress(e, 'username')}
                  placeholder="Enter Instagram username (e.g., @natgeo)"
                  className="main-input h-16 bg-zinc-900/50 border-zinc-800 text-lg placeholder:text-zinc-600 focus:ring-2 focus:ring-zinc-700 focus:border-transparent"
                  data-testid="username-input"
                  disabled={isLoading}
                />
              </div>
              <p className="text-xs text-zinc-600 mt-2 text-center">
                Fetch recent reels from any public Instagram profile
              </p>
              <div className="flex justify-center mt-6">
                <Button
                  onClick={handleFetchByUsername}
                  disabled={isLoading || !username.trim()}
                  className="primary-btn h-12 px-8"
                  data-testid="fetch-username-btn"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Fetching...</span>
                    </>
                  ) : (
                    <>
                      <User className="w-5 h-5" />
                      <span>Fetch Reels</span>
                    </>
                  )}
                </Button>
              </div>
            </TabsContent>
          </Tabs>

          {/* Error Message */}
          {error && (
            <div className="error-message" data-testid="error-message">
              <div className="flex items-center justify-center gap-2">
                <AlertCircle className="w-5 h-5" />
                <span>{error}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Results */}
      {isLoading ? (
        <div className="video-grid" data-testid="loading-grid">
          <LoadingSkeleton />
          <LoadingSkeleton />
          <LoadingSkeleton />
        </div>
      ) : videos.length > 0 ? (
        <div className="video-grid" data-testid="video-grid">
          {videos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              onDownload={handleDownload}
              isDownloading={downloadingId === video.id}
            />
          ))}
        </div>
      ) : !error && (
        <EmptyState />
      )}

      {/* Footer */}
      <footer className="py-8 text-center border-t border-white/5">
        <p className="text-xs text-zinc-600 font-mono uppercase tracking-widest">
          For personal use only
        </p>
      </footer>
    </div>
  );
}

export default App;
