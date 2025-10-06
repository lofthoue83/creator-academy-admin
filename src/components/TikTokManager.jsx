import { useState, useEffect } from 'react';
import { 
  FiSearch, FiDownload, FiEye, FiHeart, FiMessageCircle, 
  FiShare2, FiExternalLink, FiCheck, FiAlertCircle, FiMail, FiClock
} from 'react-icons/fi';
import { FaHashtag, FaUserCircle, FaInstagram, FaLinkedin, FaTiktok, FaHeart, FaRegHeart, FaHistory } from 'react-icons/fa';
import { MdVerified } from 'react-icons/md';
import axios from 'axios';
// Temporär - sollte aus env kommen
import { APIFY_API_TOKEN } from '../config/secrets';

function TikTokManager() {
  const [searchType, setSearchType] = useState('hashtag');
  const [searchQuery, setSearchQuery] = useState('');
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [selectedVideos, setSelectedVideos] = useState(new Set());
  const [showHistory, setShowHistory] = useState(false);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [favorites, setFavorites] = useState(() => {
    const saved = localStorage.getItem('tiktokFavorites');
    return saved ? JSON.parse(saved) : {};
  });
  const [searchHistory, setSearchHistory] = useState(() => {
    const saved = localStorage.getItem('tiktokSearchHistory');
    if (saved) {
      const history = JSON.parse(saved);
      // Clean up searches older than 30 days
      const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      const filtered = history.filter(item => 
        item.isPermanent || new Date(item.timestamp).getTime() > thirtyDaysAgo
      );
      return filtered;
    }
    return [];
  });

  // Fetch TikTok Videos
  const fetchVideos = async (isLoadMore = false) => {
    if (!searchQuery) {
      setError('Bitte gib einen Suchbegriff ein');
      return;
    }

    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setCurrentOffset(0);
      setVideos([]);
    }
    setError('');
    
    try {
      // Call our backend API instead of Apify directly
      const response = await axios.post(
        'http://localhost:3001/api/tiktok/search',
        {
          searchType,
          searchQuery,
          offset: isLoadMore ? currentOffset : 0,
          limit: isLoadMore ? 20 : 40
        }
      );
      
      // Check if we got videos
      if (response.data && response.data.length > 0) {
        if (isLoadMore) {
          // Append to existing videos
          setVideos(prev => [...prev, ...response.data]);
          setCurrentOffset(prev => prev + response.data.length);
        } else {
          // Replace videos
          setVideos(response.data);
          setCurrentOffset(response.data.length);
          // Save to search history
          saveSearchToHistory(searchType, searchQuery, response.data);
        }
        
        // Check if there might be more videos
        setHasMore(response.data.length === (isLoadMore ? 20 : 40));
      } else {
        if (!isLoadMore) {
          setError('Keine Videos gefunden. Versuche einen anderen Hashtag (z.B. "fyp", "viral", "trending")');
          setVideos([]);
        }
        setHasMore(false);
      }
    } catch (err) {
      console.error('Error fetching videos:', err);
      if (err.response?.status === 404) {
        setError('Keine Videos gefunden. Der Hashtag/Profil existiert möglicherweise nicht.');
      } else {
        setError(err.response?.data?.error || err.message || 'Fehler beim Laden der Videos. Versuche es später nochmal.');
      }
      setHasMore(false);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Load more videos
  const loadMoreVideos = () => {
    fetchVideos(true);
  };

  // Toggle video selection
  const toggleVideoSelection = (videoId) => {
    const newSelection = new Set(selectedVideos);
    if (newSelection.has(videoId)) {
      newSelection.delete(videoId);
    } else {
      newSelection.add(videoId);
    }
    setSelectedVideos(newSelection);
  };

  // Format numbers
  const formatCount = (count) => {
    if (!count) return '0';
    if (count > 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    } else if (count > 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
  };

  // Extract emails from text
  const extractEmails = (text) => {
    if (!text) return [];
    const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi;
    return text.match(emailRegex) || [];
  };

  // Extract Instagram handles from text
  const extractInstagram = (text) => {
    if (!text) return [];
    // Match @username or instagram.com/username or ig: username
    const igRegex = /(?:@|(?:instagram\.com\/)|(?:ig:\s*))([a-zA-Z0-9_.]+)/gi;
    const matches = [];
    let match;
    while ((match = igRegex.exec(text)) !== null) {
      matches.push(match[1]);
    }
    return [...new Set(matches)]; // Remove duplicates
  };

  // Extract LinkedIn profiles from text
  const extractLinkedIn = (text) => {
    if (!text) return [];
    // Match linkedin.com/in/username or LinkedIn: username
    const linkedInRegex = /(?:linkedin\.com\/in\/|linkedin:\s*)([a-zA-Z0-9-]+)/gi;
    const matches = [];
    let match;
    while ((match = linkedInRegex.exec(text)) !== null) {
      matches.push(match[1]);
    }
    return [...new Set(matches)];
  };

  // Render signature with clickable emails
  const renderSignature = (signature) => {
    if (!signature) return null;
    
    const emails = extractEmails(signature);
    
    if (emails.length === 0) {
      return <p className="author-signature">{signature}</p>;
    }

    // Replace emails with clickable links
    let processedSignature = signature;
    emails.forEach(email => {
      processedSignature = processedSignature.replace(
        email,
        `<a href="mailto:${email}" class="email-link">${email}</a>`
      );
    });

    return (
      <div className="author-signature">
        <div dangerouslySetInnerHTML={{ __html: processedSignature }} />
      </div>
    );
  };

  // Toggle favorite
  const toggleFavorite = (video) => {
    const creatorId = video.authorMeta?.nickName || video.authorMeta?.name;
    if (!creatorId) return;

    const newFavorites = { ...favorites };
    
    if (newFavorites[creatorId]) {
      // If creator exists, add/update video
      const existingVideos = newFavorites[creatorId].videos || [];
      const videoExists = existingVideos.some(v => v.id === video.id);
      
      if (!videoExists) {
        newFavorites[creatorId].videos.push(video);
      } else {
        // Remove if clicking again
        delete newFavorites[creatorId];
      }
    } else {
      // Add new creator with their data
      newFavorites[creatorId] = {
        creatorInfo: {
          name: video.authorMeta?.name,
          nickName: video.authorMeta?.nickName,
          avatar: video.authorMeta?.avatar,
          signature: video.authorMeta?.signature,
          verified: video.authorMeta?.verified
        },
        videos: [video],
        status: 'new',
        notes: '',
        tags: [],
        addedAt: new Date().toISOString(),
        lastContactedAt: null
      };
    }

    setFavorites(newFavorites);
    localStorage.setItem('tiktokFavorites', JSON.stringify(newFavorites));
  };

  // Check if creator is favorited
  const isFavorited = (video) => {
    const creatorId = video.authorMeta?.nickName || video.authorMeta?.name;
    return creatorId && favorites[creatorId] !== undefined;
  };

  // Save search to history
  const saveSearchToHistory = (type, query, results) => {
    // Get first 4 thumbnail URLs for preview
    const thumbnails = results.slice(0, 4).map(video => 
      video.covers?.default || video.covers?.origin || video.authorMeta?.avatar
    ).filter(Boolean);

    const newEntry = {
      id: `${type}_${query}_${Date.now()}`,
      searchType: type,
      searchQuery: query,
      videoCount: results.length,
      videos: results,
      thumbnails: thumbnails,
      timestamp: new Date().toISOString(),
      isPermanent: false
    };

    // Check if same search exists today (update instead of duplicate)
    const today = new Date().toDateString();
    const updatedHistory = searchHistory.filter(item => {
      const itemDate = new Date(item.timestamp).toDateString();
      return !(item.searchType === type && item.searchQuery === query && itemDate === today && !item.isPermanent);
    });

    // Add new entry at beginning
    updatedHistory.unshift(newEntry);

    // Keep only last 30 non-permanent entries plus all permanent ones
    const permanentEntries = updatedHistory.filter(item => item.isPermanent);
    const temporaryEntries = updatedHistory.filter(item => !item.isPermanent).slice(0, 30);
    const finalHistory = [...permanentEntries, ...temporaryEntries];

    setSearchHistory(finalHistory);
    localStorage.setItem('tiktokSearchHistory', JSON.stringify(finalHistory));
  };

  // Toggle permanent status for search history item
  const togglePermanentSearch = (searchId) => {
    const updatedHistory = searchHistory.map(item => 
      item.id === searchId ? { ...item, isPermanent: !item.isPermanent } : item
    );
    setSearchHistory(updatedHistory);
    localStorage.setItem('tiktokSearchHistory', JSON.stringify(updatedHistory));
  };

  // Load search from history
  const loadSearchFromHistory = (historyItem) => {
    setSearchType(historyItem.searchType);
    setSearchQuery(historyItem.searchQuery);
    setVideos(historyItem.videos);
    setShowHistory(false);
  };

  // Delete search from history
  const deleteSearchFromHistory = (searchId) => {
    const updatedHistory = searchHistory.filter(item => item.id !== searchId);
    setSearchHistory(updatedHistory);
    localStorage.setItem('tiktokSearchHistory', JSON.stringify(updatedHistory));
  };

  // Group searches by date
  const groupSearchesByDate = () => {
    const grouped = {};
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();

    searchHistory.forEach(item => {
      const itemDate = new Date(item.timestamp).toDateString();
      let groupKey;

      if (item.isPermanent) {
        groupKey = '⭐ Gespeicherte Listen';
      } else if (itemDate === today) {
        groupKey = '📅 Heute';
      } else if (itemDate === yesterday) {
        groupKey = '📅 Gestern';
      } else {
        const date = new Date(item.timestamp);
        groupKey = `📅 ${date.getDate()}. ${date.toLocaleDateString('de-DE', { month: 'short' })}`;
      }

      if (!grouped[groupKey]) grouped[groupKey] = [];
      grouped[groupKey].push(item);
    });

    return grouped;
  };

  // Format time ago
  const formatTimeAgo = (timestamp) => {
    const now = Date.now();
    const then = new Date(timestamp).getTime();
    const diff = now - then;

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `vor ${minutes} Minuten`;
    if (hours < 24) return `vor ${hours} Stunden`;
    if (days < 30) return `vor ${days} Tagen`;
    return new Date(timestamp).toLocaleDateString('de-DE');
  };

  // Import selected videos
  const importVideos = () => {
    const selectedVideoData = videos.filter(v => selectedVideos.has(v.id));
    console.log('Importing videos:', selectedVideoData);
    
    // Hier würde der Import zu Supabase/iOS App erfolgen
    localStorage.setItem('importedVideos', JSON.stringify(selectedVideoData));
    alert(`${selectedVideoData.length} Videos wurden importiert!`);
    setSelectedVideos(new Set());
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">TikTok Manager</h1>
        <p className="page-subtitle">Suche und importiere TikTok Videos für die Creator Academy</p>
      </div>

      {/* Search Section */}
      <div className="search-section">
        <h2 className="search-header">Video Suche</h2>
        
        {/* Search Type Toggle */}
        <div className="search-type-toggle">
          <button
            className={`toggle-btn ${searchType === 'hashtag' ? 'active' : ''}`}
            onClick={() => setSearchType('hashtag')}
          >
            <FaHashtag style={{ marginRight: '6px' }} />
            Hashtag
          </button>
          <button
            className={`toggle-btn ${searchType === 'profile' ? 'active' : ''}`}
            onClick={() => setSearchType('profile')}
          >
            <FaUserCircle style={{ marginRight: '6px' }} />
            Profil
          </button>
          <button
            className="toggle-btn history-btn"
            onClick={() => setShowHistory(!showHistory)}
          >
            <FaHistory style={{ marginRight: '6px' }} />
            Frühere Suchergebnisse ({searchHistory.length})
          </button>
        </div>

        {/* Search Input */}
        <div className="search-controls">
          <input
            type="text"
            className="search-input"
            placeholder={searchType === 'hashtag' ? 'z.B. fyp, creatoracademy' : 'z.B. @username'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && fetchVideos()}
          />
          <button 
            className="btn btn-primary" 
            onClick={fetchVideos}
            disabled={loading}
          >
            <FiSearch />
            {loading ? 'Lade...' : 'Suchen'}
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="error">
            <FiAlertCircle /> {error}
          </div>
        )}

        {/* Search History Modal */}
        {showHistory && (
          <div className="search-history-modal">
            <div className="history-header">
              <h3>Frühere Suchergebnisse</h3>
              <button 
                className="close-btn"
                onClick={() => setShowHistory(false)}
              >
                ✕
              </button>
            </div>
            
            {searchHistory.length === 0 ? (
              <div className="history-empty">
                <FiClock />
                <p>Noch keine Suchergebnisse vorhanden</p>
              </div>
            ) : (
              <div className="history-list">
                {Object.entries(groupSearchesByDate()).map(([dateGroup, searches]) => (
                  <div key={dateGroup} className="history-group">
                    <h4 className="history-date">{dateGroup}</h4>
                    {searches.map(item => (
                      <div key={item.id} className="history-item">
                        <div className="history-item-content" onClick={() => loadSearchFromHistory(item)}>
                          <div className="history-icon">
                            {item.searchType === 'hashtag' ? <FaHashtag /> : <FaUserCircle />}
                          </div>
                          <div className="history-details">
                            <div className="history-query">
                              {item.searchQuery}
                              <span className="video-count">({item.videoCount} Videos)</span>
                            </div>
                            <div className="history-time">
                              {formatTimeAgo(item.timestamp)}
                            </div>
                            {/* Thumbnail Preview */}
                            {item.thumbnails && item.thumbnails.length > 0 && (
                              <div className="history-thumbnails">
                                {item.thumbnails.slice(0, 4).map((thumb, idx) => (
                                  <img 
                                    key={idx} 
                                    src={thumb} 
                                    alt=""
                                    className="history-thumb"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="history-actions">
                          <button
                            className={`heart-btn ${item.isPermanent ? 'active' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePermanentSearch(item.id);
                            }}
                            title={item.isPermanent ? 'Aus dauerhaften Listen entfernen' : 'Als dauerhafte Liste speichern'}
                          >
                            {item.isPermanent ? <FaHeart /> : <FaRegHeart />}
                          </button>
                          {!item.isPermanent && (
                            <button
                              className="delete-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteSearchFromHistory(item.id);
                              }}
                              title="Löschen"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Import Actions */}
      {selectedVideos.size > 0 && (
        <div style={{ marginBottom: '2rem' }}>
          <button 
            className="btn btn-primary"
            onClick={importVideos}
          >
            <FiDownload />
            {selectedVideos.size} Videos importieren
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="loading">
          <div className="spinner"></div>
          <p>Lade TikTok Videos...</p>
          <p style={{ fontSize: '0.875rem', opacity: 0.6 }}>Dies kann 10-30 Sekunden dauern</p>
        </div>
      )}

      {/* Video Grid */}
      {!loading && videos.length > 0 && (
        <div className="video-grid">
          {videos.map((video) => (
            <div key={video.id} className="video-card">
              {/* Thumbnail */}
              <div style={{ position: 'relative' }}>
                <img 
                  src={video.covers?.default || video.covers?.origin}
                  alt={video.text || 'TikTok Video'}
                  className="video-thumbnail"
                />
                
                {/* Selection Checkbox */}
                <button
                  onClick={() => toggleVideoSelection(video.id)}
                  style={{
                    position: 'absolute',
                    top: '1rem',
                    right: '1rem',
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    border: '2px solid #fff',
                    background: selectedVideos.has(video.id) ? '#ffd700' : 'rgba(0,0,0,0.5)',
                    color: selectedVideos.has(video.id) ? '#000' : '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  {selectedVideos.has(video.id) && <FiCheck />}
                </button>

                {/* Favorite Heart */}
                <button
                  onClick={() => toggleFavorite(video)}
                  className="favorite-btn"
                  title={isFavorited(video) ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}
                >
                  {isFavorited(video) ? <FaHeart /> : <FaRegHeart />}
                </button>
              </div>

              <div className="video-info">
                {/* Author */}
                <div className="video-author">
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

                {/* Signature with Multi-Channel Contact */}
                {video.authorMeta?.signature && (
                  <div className="signature-section">
                    {renderSignature(video.authorMeta.signature)}
                    
                    {/* Contact Buttons */}
                    <div className="contact-buttons">
                      {extractEmails(video.authorMeta.signature).length > 0 && (
                        <button 
                          className="btn-contact btn-contact-email"
                          onClick={() => {
                            const emails = extractEmails(video.authorMeta.signature);
                            if (emails.length > 0) {
                              window.location.href = `mailto:${emails[0]}?subject=Kooperation%20Anfrage&body=Hallo%20${video.authorMeta.name},%0A%0AIch%20habe%20dein%20TikTok%20Video%20gesehen%20und%20würde%20gerne%20über%20eine%20Kooperation%20sprechen.`;
                            }
                          }}
                          title={`Email: ${extractEmails(video.authorMeta.signature)[0]}`}
                        >
                          <FiMail />
                          Email
                        </button>
                      )}
                      
                      {extractInstagram(video.authorMeta.signature).length > 0 && (
                        <button 
                          className="btn-contact btn-contact-instagram"
                          onClick={() => {
                            const handles = extractInstagram(video.authorMeta.signature);
                            if (handles.length > 0) {
                              window.open(`https://instagram.com/${handles[0]}`, '_blank');
                            }
                          }}
                          title={`Instagram: @${extractInstagram(video.authorMeta.signature)[0]}`}
                        >
                          <FaInstagram />
                          Instagram
                        </button>
                      )}
                      
                      {extractLinkedIn(video.authorMeta.signature).length > 0 && (
                        <button 
                          className="btn-contact btn-contact-linkedin"
                          onClick={() => {
                            const profiles = extractLinkedIn(video.authorMeta.signature);
                            if (profiles.length > 0) {
                              window.open(`https://linkedin.com/in/${profiles[0]}`, '_blank');
                            }
                          }}
                          title={`LinkedIn: ${extractLinkedIn(video.authorMeta.signature)[0]}`}
                        >
                          <FaLinkedin />
                          LinkedIn
                        </button>
                      )}
                      
                      {/* Always show TikTok button */}
                      <button 
                        className="btn-contact btn-contact-tiktok"
                        onClick={() => {
                          window.open(`https://www.tiktok.com/@${video.authorMeta?.nickName}`, '_blank');
                        }}
                        title={`TikTok: @${video.authorMeta?.nickName}`}
                      >
                        <FaTiktok />
                        TikTok
                      </button>
                    </div>
                  </div>
                )}

                {/* Description */}
                {video.text && (
                  <p className="video-description">{video.text}</p>
                )}

                {/* Stats */}
                <div className="video-stats">
                  <span className="stat">
                    <FiEye /> {formatCount(video.playCount)}
                  </span>
                  <span className="stat">
                    <FiHeart /> {formatCount(video.diggCount)}
                  </span>
                  <span className="stat">
                    <FiMessageCircle /> {formatCount(video.commentCount)}
                  </span>
                  <span className="stat">
                    <FiShare2 /> {formatCount(video.shareCount)}
                  </span>
                </div>

                {/* Actions */}
                <div className="video-actions">
                  <button 
                    className="btn btn-secondary"
                    onClick={() => window.open(`https://www.tiktok.com/@${video.authorMeta?.nickName}/video/${video.id}`, '_blank')}
                  >
                    <FiExternalLink />
                    Auf TikTok ansehen
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Load More Button */}
      {!loading && !loadingMore && videos.length > 0 && hasMore && (
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <button 
            className="btn btn-primary"
            onClick={loadMoreVideos}
            style={{ padding: '1rem 2rem', fontSize: '1.1rem' }}
          >
            <FiDownload style={{ marginRight: '0.5rem' }} />
            Weitere 20 Videos laden
          </button>
        </div>
      )}

      {/* Loading More Indicator */}
      {loadingMore && (
        <div className="loading" style={{ padding: '2rem' }}>
          <div className="spinner"></div>
          <p>Lade weitere Videos...</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && videos.length === 0 && (
        <div className="empty-state">
          <FiSearch />
          <h3>Keine Videos gefunden</h3>
          <p>Suche nach Hashtags oder Profilen um Videos zu finden</p>
        </div>
      )}
    </div>
  );
}

export default TikTokManager;