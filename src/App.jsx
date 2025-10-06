import { useState } from 'react';
import './App.css';
import {
  FiHome, FiVideo, FiSettings, FiDownload, FiSearch,
  FiHeart, FiMessageCircle, FiShare2, FiEye, FiCheck,
  FiTrendingUp, FiUsers, FiHash, FiStar, FiPackage, FiImage
} from 'react-icons/fi';
import { FaTiktok, FaHeart, FaAmazon } from 'react-icons/fa';
import { MdVerified, MdAutoAwesome } from 'react-icons/md';
import TikTokManager from './components/TikTokManager';
import Favorites from './components/Favorites';
import VideoHighlights from './components/VideoHighlights';
import AmazonResearch from './components/AmazonResearch';
import ImageGenerator from './components/ImageGenerator';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="app">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <FaTiktok />
            <span>Creator Admin</span>
          </div>
        </div>
        
        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <FiHome />
            <span>Dashboard</span>
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'tiktok' ? 'active' : ''}`}
            onClick={() => setActiveTab('tiktok')}
          >
            <FiVideo />
            <span>TikTok Manager</span>
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'favorites' ? 'active' : ''}`}
            onClick={() => setActiveTab('favorites')}
          >
            <FaHeart />
            <span>Creator CRM</span>
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'highlights' ? 'active' : ''}`}
            onClick={() => setActiveTab('highlights')}
          >
            <FiStar />
            <span>Video Highlights</span>
          </button>
          
          <button
            className={`nav-item ${activeTab === 'amazon' ? 'active' : ''}`}
            onClick={() => setActiveTab('amazon')}
          >
            <FaAmazon />
            <span>Amazon Research</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'images' ? 'active' : ''}`}
            onClick={() => setActiveTab('images')}
          >
            <MdAutoAwesome />
            <span>AI Bilder</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <FiSettings />
            <span>Einstellungen</span>
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'tiktok' && <TikTokManager />}
        {activeTab === 'favorites' && <Favorites />}
        {activeTab === 'highlights' && <VideoHighlights />}
        {activeTab === 'amazon' && <AmazonResearch />}
        {activeTab === 'images' && <ImageGenerator />}
        {activeTab === 'settings' && <Settings />}
      </main>
    </div>
  );
}

// Dashboard Component
function Dashboard() {
  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Willkommen im Creator Academy Admin Panel</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Importierte Videos</div>
          <div className="stat-value">0</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-label">Aktive Hashtags</div>
          <div className="stat-value">0</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-label">Verfolgte Profile</div>
          <div className="stat-value">0</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-label">API Credits</div>
          <div className="stat-value">1000</div>
        </div>
      </div>

      <div className="search-section">
        <h2 className="search-header">Quick Actions</h2>
        <div className="search-controls">
          <button 
            className="btn btn-primary"
            onClick={() => alert('Wechsle zu TikTok Manager Tab')}
          >
            <FiSearch />
            Videos suchen
          </button>
          <button className="btn btn-secondary">
            <FiDownload />
            Export starten
          </button>
        </div>
      </div>
    </div>
  );
}

// Settings Component
function Settings() {
  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Einstellungen</h1>
        <p className="page-subtitle">API Konfiguration und App-Einstellungen</p>
      </div>

      <div className="search-section">
        <h2 className="search-header">API Konfiguration</h2>
        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', marginBottom: '0.5rem', color: 'rgba(255,255,255,0.7)' }}>
            Apify API Token
          </label>
          <input 
            type="password" 
            className="search-input" 
            placeholder="apify_api_..." 
            style={{ width: '100%' }}
          />
        </div>
        <button className="btn btn-primary">
          Token speichern
        </button>
      </div>

      <div className="search-section">
        <h2 className="search-header">Supabase Integration</h2>
        <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: '1rem' }}>
          Kommt bald: Direkte Integration mit Supabase für automatisches Video-Import
        </p>
        <button className="btn btn-secondary" disabled>
          Supabase verbinden
        </button>
      </div>
    </div>
  );
}

export default App
