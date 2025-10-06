import { useState, useEffect } from 'react';
import { 
  FiLink, FiDownload, FiEye, FiHeart, FiMessageCircle, 
  FiShare2, FiExternalLink, FiTrash2, FiCopy, FiCheck,
  FiMusic, FiCalendar, FiTrendingUp
} from 'react-icons/fi';
import { 
  FaTiktok, FaHashtag, FaPlay
} from 'react-icons/fa';
import { MdVerified } from 'react-icons/md';
import axios from 'axios';

function VideoHighlights() {
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [highlights, setHighlights] = useState(() => {
    const saved = localStorage.getItem('tiktokHighlights');
    return saved ? JSON.parse(saved) : [];
  });

  // Extract video ID from TikTok URL
  const extractVideoId = (url) => {
    const match = url.match(/video\/(\d+)/);
    return match ? match[1] : null;
  };

  // Extract username from TikTok URL
  const extractUsername = (url) => {
    const match = url.match(/@([^\/]+)/);
    return match ? match[1] : null;
  };

  // Fetch single video data
  const fetchVideoData = async () => {
    if (!videoUrl) {
      setError('Bitte gib eine TikTok Video URL ein');
      return;
    }

    const videoId = extractVideoId(videoUrl);
    const username = extractUsername(videoUrl);

    if (!videoId || !username) {
      setError('Ungültige TikTok URL. Format: https://www.tiktok.com/@username/video/123...');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Call backend to fetch video data
      const response = await axios.post(
        'http://localhost:3001/api/tiktok/video',
        {
          videoUrl,
          videoId,
          username
        }
      );

      if (response.data) {
        addHighlight(response.data);
        setVideoUrl('');
      } else {
        setError('Video konnte nicht geladen werden');
      }
    } catch (err) {
      console.error('Error fetching video:', err);
      setError('Fehler beim Laden des Videos. Versuche es später nochmal.');
    } finally {
      setLoading(false);
    }
  };

  // Add video to highlights
  const addHighlight = (videoData) => {
    const newHighlight = {
      ...videoData,
      highlightedAt: new Date().toISOString(),
      notes: '',
      tags: []
    };

    const updatedHighlights = [newHighlight, ...highlights];
    setHighlights(updatedHighlights);
    localStorage.setItem('tiktokHighlights', JSON.stringify(updatedHighlights));
  };

  // Remove highlight
  const removeHighlight = (videoId) => {
    const updatedHighlights = highlights.filter(h => h.id !== videoId);
    setHighlights(updatedHighlights);
    localStorage.setItem('tiktokHighlights', JSON.stringify(updatedHighlights));
  };

  // Update notes
  const updateNotes = (videoId, notes) => {
    const updatedHighlights = highlights.map(h => 
      h.id === videoId ? { ...h, notes } : h
    );
    setHighlights(updatedHighlights);
    localStorage.setItem('tiktokHighlights', JSON.stringify(updatedHighlights));
  };

  // Add tag
  const addTag = (videoId, tag) => {
    const updatedHighlights = highlights.map(h => {
      if (h.id === videoId) {
        const tags = h.tags || [];
        if (!tags.includes(tag)) {
          return { ...h, tags: [...tags, tag] };
        }
      }
      return h;
    });
    setHighlights(updatedHighlights);
    localStorage.setItem('tiktokHighlights', JSON.stringify(updatedHighlights));
  };

  // Remove tag
  const removeTag = (videoId, tag) => {
    const updatedHighlights = highlights.map(h => 
      h.id === videoId ? { ...h, tags: h.tags.filter(t => t !== tag) } : h
    );
    setHighlights(updatedHighlights);
    localStorage.setItem('tiktokHighlights', JSON.stringify(updatedHighlights));
  };

  // Format numbers
  const formatCount = (count) => {
    if (!count) return '0';
    if (count > 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count > 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  // Format date
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Calculate engagement rate
  const calculateEngagement = (video) => {
    const views = video.playCount || 0;
    const likes = video.diggCount || 0;
    const comments = video.commentCount || 0;
    const shares = video.shareCount || 0;
    
    if (views === 0) return 0;
    return (((likes + comments + shares) / views) * 100).toFixed(2);
  };

  // Copy video URL
  const copyUrl = (url) => {
    navigator.clipboard.writeText(url);
  };

  return (
    <div className="highlights-container">
      <div className="page-header">
        <h1 className="page-title">TikTok Video Highlights</h1>
        <p className="page-subtitle">Speichere und analysiere wichtige TikTok Videos</p>
      </div>

      {/* Add Video Section */}
      <div className="add-highlight-section">
        <h2 className="section-header">Video hinzufügen</h2>
        <div className="url-input-group">
          <FiLink className="url-icon" />
          <input
            type="text"
            className="url-input"
            placeholder="https://www.tiktok.com/@username/video/123..."
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && fetchVideoData()}
          />
          <button 
            className="btn btn-primary"
            onClick={fetchVideoData}
            disabled={loading}
          >
            {loading ? 'Lade...' : 'Video hinzufügen'}
          </button>
        </div>
        
        {error && (
          <div className="error">
            {error}
          </div>
        )}
      </div>

      {/* Stats Overview */}
      <div className="highlights-stats">
        <div className="stat-card">
          <div className="stat-label">Gespeicherte Videos</div>
          <div className="stat-value">{highlights.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Gesamte Views</div>
          <div className="stat-value">
            {formatCount(highlights.reduce((sum, h) => sum + (h.playCount || 0), 0))}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Gesamte Likes</div>
          <div className="stat-value">
            {formatCount(highlights.reduce((sum, h) => sum + (h.diggCount || 0), 0))}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Ø Engagement</div>
          <div className="stat-value">
            {highlights.length > 0 
              ? (highlights.reduce((sum, h) => sum + parseFloat(calculateEngagement(h)), 0) / highlights.length).toFixed(2)
              : 0}%
          </div>
        </div>
      </div>

      {/* Highlights Grid */}
      <div className="highlights-grid">
        {highlights.length === 0 ? (
          <div className="empty-state">
            <FaTiktok />
            <h3>Keine Videos gespeichert</h3>
            <p>Füge TikTok Video URLs hinzu um sie zu speichern und zu analysieren</p>
          </div>
        ) : (
          highlights.map((video) => (
            <div key={video.id} className="highlight-card">
              {/* Video Preview */}
              <div className="video-preview-container">
                <img 
                  src={video.covers?.default || video.covers?.origin || video.authorMeta?.avatar}
                  alt={video.text || 'TikTok Video'}
                  className="video-preview"
                />
                <div className="video-overlay">
                  <button 
                    className="play-button"
                    onClick={() => window.open(`https://www.tiktok.com/@${video.authorMeta?.nickName}/video/${video.id}`, '_blank')}
                  >
                    <FaPlay />
                  </button>
                  <div className="video-duration">
                    {video.videoMeta?.duration ? `${video.videoMeta.duration}s` : ''}
                  </div>
                </div>
              </div>

              {/* Video Info */}
              <div className="highlight-info">
                {/* Author */}
                <div className="author-section">
                  <img 
                    src={video.authorMeta?.avatar}
                    alt={video.authorMeta?.name}
                    className="author-avatar"
                  />
                  <div className="author-details">
                    <div className="author-name">
                      {video.authorMeta?.name}
                      {video.authorMeta?.verified && <MdVerified className="verified-badge" />}
                    </div>
                    <div className="author-username">@{video.authorMeta?.nickName}</div>
                  </div>
                </div>

                {/* Description */}
                {video.text && (
                  <p className="video-description">{video.text}</p>
                )}

                {/* Hashtags */}
                {video.hashtags && video.hashtags.length > 0 && (
                  <div className="hashtags-section">
                    {video.hashtags.slice(0, 5).map((tag, idx) => (
                      <span key={idx} className="hashtag">
                        <FaHashtag /> {tag.name || tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Music */}
                {video.musicMeta && (
                  <div className="music-section">
                    <FiMusic />
                    <span>{video.musicMeta.musicName} - {video.musicMeta.musicAuthor}</span>
                  </div>
                )}

                {/* Stats Grid */}
                <div className="stats-grid">
                  <div className="stat-item">
                    <FiEye />
                    <span>{formatCount(video.playCount)}</span>
                  </div>
                  <div className="stat-item">
                    <FiHeart />
                    <span>{formatCount(video.diggCount)}</span>
                  </div>
                  <div className="stat-item">
                    <FiMessageCircle />
                    <span>{formatCount(video.commentCount)}</span>
                  </div>
                  <div className="stat-item">
                    <FiShare2 />
                    <span>{formatCount(video.shareCount)}</span>
                  </div>
                </div>

                {/* Engagement Rate */}
                <div className="engagement-section">
                  <FiTrendingUp />
                  <span>Engagement Rate: {calculateEngagement(video)}%</span>
                </div>

                {/* Create Time */}
                <div className="date-section">
                  <FiCalendar />
                  <span>Erstellt: {formatDate(video.createTime * 1000)}</span>
                </div>

                {/* Notes */}
                <div className="notes-section">
                  <textarea
                    className="notes-input"
                    placeholder="Notizen hinzufügen..."
                    value={video.notes || ''}
                    onChange={(e) => updateNotes(video.id, e.target.value)}
                  />
                </div>

                {/* Tags */}
                <div className="tags-section">
                  {video.tags?.map((tag, idx) => (
                    <span key={idx} className="tag">
                      {tag}
                      <button 
                        className="remove-tag"
                        onClick={() => removeTag(video.id, tag)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <button 
                    className="add-tag-btn"
                    onClick={() => {
                      const tag = prompt('Tag hinzufügen:');
                      if (tag) addTag(video.id, tag);
                    }}
                  >
                    + Tag
                  </button>
                </div>

                {/* Actions */}
                <div className="highlight-actions">
                  <button 
                    className="btn btn-secondary"
                    onClick={() => window.open(`https://www.tiktok.com/@${video.authorMeta?.nickName}/video/${video.id}`, '_blank')}
                  >
                    <FiExternalLink /> Auf TikTok
                  </button>
                  <button 
                    className="btn btn-secondary"
                    onClick={() => copyUrl(`https://www.tiktok.com/@${video.authorMeta?.nickName}/video/${video.id}`)}
                  >
                    <FiCopy /> URL kopieren
                  </button>
                  <button 
                    className="btn-delete"
                    onClick={() => removeHighlight(video.id)}
                  >
                    <FiTrash2 />
                  </button>
                </div>

                {/* Highlighted Date */}
                <div className="highlighted-date">
                  Gespeichert: {formatDate(video.highlightedAt)}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default VideoHighlights;