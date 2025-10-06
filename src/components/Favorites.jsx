import { useState, useEffect } from 'react';
import { 
  FiMail, FiMessageCircle, FiEdit3, FiTrash2, 
  FiTag, FiCalendar, FiUser, FiExternalLink
} from 'react-icons/fi';
import { 
  FaInstagram, FaLinkedin, FaTiktok, FaHeart, 
  FaCheckCircle, FaTimesCircle, FaHandshake, FaClock 
} from 'react-icons/fa';
import { MdVerified } from 'react-icons/md';

function Favorites() {
  const [favorites, setFavorites] = useState(() => {
    const saved = localStorage.getItem('tiktokFavorites');
    return saved ? JSON.parse(saved) : {};
  });
  
  const [selectedCreator, setSelectedCreator] = useState(null);
  const [editingNotes, setEditingNotes] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Status options for CRM
  const statusOptions = [
    { value: 'new', label: 'Neu', icon: FiUser, color: '#gray' },
    { value: 'contacted', label: 'Kontaktiert', icon: FiMessageCircle, color: '#blue' },
    { value: 'negotiating', label: 'In Verhandlung', icon: FaHandshake, color: '#orange' },
    { value: 'deal', label: 'Deal', icon: FaCheckCircle, color: '#green' },
    { value: 'rejected', label: 'Abgelehnt', icon: FaTimesCircle, color: '#red' },
    { value: 'waiting', label: 'Wartet', icon: FaClock, color: '#purple' }
  ];

  // Update creator status
  const updateStatus = (creatorId, newStatus) => {
    const updated = { ...favorites };
    if (updated[creatorId]) {
      updated[creatorId].status = newStatus;
      if (newStatus === 'contacted' && !updated[creatorId].lastContactedAt) {
        updated[creatorId].lastContactedAt = new Date().toISOString();
      }
      setFavorites(updated);
      localStorage.setItem('tiktokFavorites', JSON.stringify(updated));
    }
  };

  // Update creator notes
  const updateNotes = (creatorId, notes) => {
    const updated = { ...favorites };
    if (updated[creatorId]) {
      updated[creatorId].notes = notes;
      setFavorites(updated);
      localStorage.setItem('tiktokFavorites', JSON.stringify(updated));
    }
    setEditingNotes(null);
  };

  // Add tag to creator
  const addTag = (creatorId, tag) => {
    const updated = { ...favorites };
    if (updated[creatorId]) {
      if (!updated[creatorId].tags) updated[creatorId].tags = [];
      if (!updated[creatorId].tags.includes(tag)) {
        updated[creatorId].tags.push(tag);
        setFavorites(updated);
        localStorage.setItem('tiktokFavorites', JSON.stringify(updated));
      }
    }
  };

  // Remove creator from favorites
  const removeCreator = (creatorId) => {
    if (confirm('Creator wirklich aus Favoriten entfernen?')) {
      const updated = { ...favorites };
      delete updated[creatorId];
      setFavorites(updated);
      localStorage.setItem('tiktokFavorites', JSON.stringify(updated));
      setSelectedCreator(null);
    }
  };

  // Calculate average engagement
  const calculateEngagement = (videos) => {
    if (!videos || videos.length === 0) return 0;
    const totalEngagement = videos.reduce((sum, video) => {
      const views = video.playCount || 0;
      const likes = video.diggCount || 0;
      return sum + (views > 0 ? (likes / views) * 100 : 0);
    }, 0);
    return (totalEngagement / videos.length).toFixed(2);
  };

  // Calculate total views
  const calculateTotalViews = (videos) => {
    if (!videos || videos.length === 0) return 0;
    return videos.reduce((sum, video) => sum + (video.playCount || 0), 0);
  };

  // Format count
  const formatCount = (count) => {
    if (!count) return '0';
    if (count > 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count > 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  // Extract contact methods
  const extractEmails = (text) => {
    if (!text) return [];
    const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi;
    return text.match(emailRegex) || [];
  };

  const extractInstagram = (text) => {
    if (!text) return [];
    const igRegex = /(?:@|(?:instagram\.com\/)|(?:ig:\s*))([a-zA-Z0-9_.]+)/gi;
    const matches = [];
    let match;
    while ((match = igRegex.exec(text)) !== null) {
      matches.push(match[1]);
    }
    return [...new Set(matches)];
  };

  const extractLinkedIn = (text) => {
    if (!text) return [];
    const linkedInRegex = /(?:linkedin\.com\/in\/|linkedin:\s*)([a-zA-Z0-9-]+)/gi;
    const matches = [];
    let match;
    while ((match = linkedInRegex.exec(text)) !== null) {
      matches.push(match[1]);
    }
    return [...new Set(matches)];
  };

  // Filter creators
  const filteredCreators = Object.entries(favorites).filter(([id, creator]) => {
    const matchesStatus = filterStatus === 'all' || creator.status === filterStatus;
    const matchesSearch = !searchTerm || 
      creator.creatorInfo.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      creator.creatorInfo.nickName?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Export as CSV
  const exportToCSV = () => {
    const csvData = Object.entries(favorites).map(([id, creator]) => ({
      Name: creator.creatorInfo.name,
      Username: `@${creator.creatorInfo.nickName}`,
      Status: creator.status,
      'Engagement Rate': `${calculateEngagement(creator.videos)}%`,
      'Total Views': calculateTotalViews(creator.videos),
      Email: extractEmails(creator.creatorInfo.signature)[0] || '',
      Instagram: extractInstagram(creator.creatorInfo.signature)[0] || '',
      Notes: creator.notes || '',
      'Added Date': new Date(creator.addedAt).toLocaleDateString('de-DE')
    }));

    const headers = Object.keys(csvData[0]).join(',');
    const rows = csvData.map(row => Object.values(row).map(v => `"${v}"`).join(',')).join('\n');
    const csv = `${headers}\n${rows}`;
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tiktok-creators-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="favorites-container">
      <div className="page-header">
        <h1 className="page-title">Creator CRM</h1>
        <p className="page-subtitle">Verwalte deine favorisierten TikTok Creator</p>
      </div>

      {/* Controls */}
      <div className="favorites-controls">
        <input
          type="text"
          placeholder="Creator suchen..."
          className="search-input"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        
        <select 
          className="status-filter"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="all">Alle Status</option>
          {statusOptions.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <button className="btn btn-secondary" onClick={exportToCSV}>
          CSV Export
        </button>
      </div>

      {/* Stats Overview */}
      <div className="crm-stats">
        <div className="stat-card">
          <div className="stat-label">Gesamt Creator</div>
          <div className="stat-value">{Object.keys(favorites).length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Neue</div>
          <div className="stat-value">
            {Object.values(favorites).filter(c => c.status === 'new').length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">In Verhandlung</div>
          <div className="stat-value">
            {Object.values(favorites).filter(c => c.status === 'negotiating').length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Deals</div>
          <div className="stat-value">
            {Object.values(favorites).filter(c => c.status === 'deal').length}
          </div>
        </div>
      </div>

      {/* Creator List */}
      <div className="creators-grid">
        {filteredCreators.length === 0 ? (
          <div className="empty-state">
            <FaHeart />
            <h3>Keine Creator gefunden</h3>
            <p>Füge Creator zu deinen Favoriten hinzu um sie hier zu verwalten</p>
          </div>
        ) : (
          filteredCreators.map(([creatorId, creator]) => {
            const emails = extractEmails(creator.creatorInfo.signature);
            const instagrams = extractInstagram(creator.creatorInfo.signature);
            const linkedins = extractLinkedIn(creator.creatorInfo.signature);
            const currentStatus = statusOptions.find(s => s.value === creator.status);

            return (
              <div key={creatorId} className="creator-card">
                {/* Creator Header */}
                <div className="creator-header">
                  <img 
                    src={creator.creatorInfo.avatar} 
                    alt={creator.creatorInfo.name}
                    className="creator-avatar"
                  />
                  <div className="creator-details">
                    <div className="creator-name">
                      {creator.creatorInfo.name}
                      {creator.creatorInfo.verified && <MdVerified className="verified-badge" />}
                    </div>
                    <div className="creator-username">@{creator.creatorInfo.nickName}</div>
                  </div>
                  
                  {/* Status Badge */}
                  <div 
                    className="status-badge"
                    style={{ 
                      background: `${currentStatus?.color}20`,
                      color: currentStatus?.color,
                      border: `1px solid ${currentStatus?.color}40`
                    }}
                  >
                    {currentStatus?.label}
                  </div>
                </div>

                {/* Metrics */}
                <div className="creator-metrics">
                  <div className="metric">
                    <span className="metric-label">Videos</span>
                    <span className="metric-value">{creator.videos?.length || 0}</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">Engagement</span>
                    <span className="metric-value">{calculateEngagement(creator.videos)}%</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">Total Views</span>
                    <span className="metric-value">{formatCount(calculateTotalViews(creator.videos))}</span>
                  </div>
                </div>

                {/* Contact Options */}
                <div className="contact-options">
                  {emails.length > 0 && (
                    <button 
                      className="btn-contact btn-contact-email"
                      onClick={() => window.location.href = `mailto:${emails[0]}`}
                    >
                      <FiMail />
                    </button>
                  )}
                  {instagrams.length > 0 && (
                    <button 
                      className="btn-contact btn-contact-instagram"
                      onClick={() => window.open(`https://instagram.com/${instagrams[0]}`, '_blank')}
                    >
                      <FaInstagram />
                    </button>
                  )}
                  {linkedins.length > 0 && (
                    <button 
                      className="btn-contact btn-contact-linkedin"
                      onClick={() => window.open(`https://linkedin.com/in/${linkedins[0]}`, '_blank')}
                    >
                      <FaLinkedin />
                    </button>
                  )}
                  <button 
                    className="btn-contact btn-contact-tiktok"
                    onClick={() => window.open(`https://tiktok.com/@${creator.creatorInfo.nickName}`, '_blank')}
                  >
                    <FaTiktok />
                  </button>
                </div>

                {/* Status Selector */}
                <div className="status-selector">
                  {statusOptions.map(status => (
                    <button
                      key={status.value}
                      className={`status-btn ${creator.status === status.value ? 'active' : ''}`}
                      onClick={() => updateStatus(creatorId, status.value)}
                      title={status.label}
                    >
                      <status.icon />
                    </button>
                  ))}
                </div>

                {/* Notes Section */}
                <div className="notes-section">
                  {editingNotes === creatorId ? (
                    <textarea
                      className="notes-input"
                      defaultValue={creator.notes}
                      placeholder="Notizen hinzufügen..."
                      onBlur={(e) => updateNotes(creatorId, e.target.value)}
                      autoFocus
                    />
                  ) : (
                    <div 
                      className="notes-display"
                      onClick={() => setEditingNotes(creatorId)}
                    >
                      {creator.notes || 'Klicke um Notizen hinzuzufügen...'}
                      <FiEdit3 className="edit-icon" />
                    </div>
                  )}
                </div>

                {/* Tags */}
                <div className="tags-section">
                  {creator.tags?.map(tag => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                  <button 
                    className="add-tag-btn"
                    onClick={() => {
                      const tag = prompt('Tag hinzufügen:');
                      if (tag) addTag(creatorId, tag);
                    }}
                  >
                    <FiTag /> +
                  </button>
                </div>

                {/* Actions */}
                <div className="creator-actions">
                  <button 
                    className="btn btn-secondary"
                    onClick={() => setSelectedCreator(creator)}
                  >
                    Videos ansehen
                  </button>
                  <button 
                    className="btn-delete"
                    onClick={() => removeCreator(creatorId)}
                  >
                    <FiTrash2 />
                  </button>
                </div>

                {/* Added Date */}
                <div className="added-date">
                  <FiCalendar /> Hinzugefügt: {new Date(creator.addedAt).toLocaleDateString('de-DE')}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Video Modal */}
      {selectedCreator && (
        <div className="modal-overlay" onClick={() => setSelectedCreator(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2>{selectedCreator.creatorInfo.name}'s Videos</h2>
            <div className="videos-list">
              {selectedCreator.videos?.map(video => (
                <div key={video.id} className="video-item">
                  <img src={video.covers?.default} alt="" />
                  <div className="video-stats">
                    <span>{formatCount(video.playCount)} Views</span>
                    <span>{formatCount(video.diggCount)} Likes</span>
                  </div>
                  <button 
                    className="btn btn-secondary"
                    onClick={() => window.open(`https://tiktok.com/@${selectedCreator.creatorInfo.nickName}/video/${video.id}`, '_blank')}
                  >
                    <FiExternalLink /> Ansehen
                  </button>
                </div>
              ))}
            </div>
            <button className="btn btn-primary" onClick={() => setSelectedCreator(null)}>
              Schließen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Favorites;