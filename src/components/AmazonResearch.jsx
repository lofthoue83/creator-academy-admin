import { useState, useEffect } from 'react';
import { FiSearch, FiPackage, FiDollarSign, FiStar, FiTrendingUp, FiExternalLink, FiFilter, FiDownload } from 'react-icons/fi';
import { FaAmazon } from 'react-icons/fa';
import axios from 'axios';

function AmazonResearch() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState('keyword'); // keyword, asin, category
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedSearches, setSavedSearches] = useState([]);
  const [filters, setFilters] = useState({
    minPrice: '',
    maxPrice: '',
    minRating: '',
    primeOnly: false,
    inStock: true
  });

  // Load saved searches
  useEffect(() => {
    const saved = localStorage.getItem('amazonSearches');
    if (saved) {
      setSavedSearches(JSON.parse(saved));
    }
  }, []);

  const searchProducts = async () => {
    if (!searchQuery) {
      setError('Bitte geben Sie einen Suchbegriff ein');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await axios.post('http://localhost:3001/api/amazon/search', {
        searchType,
        query: searchQuery,
        filters,
        limit: 50
      });
      
      setProducts(response.data);
      
      // Save search
      const newSearch = {
        id: Date.now(),
        query: searchQuery,
        type: searchType,
        timestamp: new Date().toISOString(),
        resultCount: response.data.length
      };
      
      const updatedSearches = [newSearch, ...savedSearches].slice(0, 30);
      setSavedSearches(updatedSearches);
      localStorage.setItem('amazonSearches', JSON.stringify(updatedSearches));
      
    } catch (err) {
      setError('Fehler beim Abrufen der Amazon-Daten: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const analyzeProduct = async (asin) => {
    setLoading(true);
    try {
      const response = await axios.post('http://localhost:3001/api/amazon/analyze', {
        asin,
        includeReviews: true
      });
      
      // Show detailed analysis in modal or expand view
      console.log('Product Analysis:', response.data);
      alert('Detaillierte Analyse wurde in der Konsole ausgegeben');
    } catch (err) {
      setError('Fehler bei der Produktanalyse: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    if (products.length === 0) return;

    const headers = ['ASIN', 'Title', 'Price', 'Rating', 'Reviews', 'Prime', 'URL'];
    const csvContent = [
      headers.join(','),
      ...products.map(p => [
        p.asin,
        `"${p.title}"`,
        p.price,
        p.rating,
        p.reviewsCount,
        p.isPrime ? 'Yes' : 'No',
        p.url
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `amazon-research-${Date.now()}.csv`;
    a.click();
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">
          <FaAmazon style={{ marginRight: '0.5rem', color: '#FF9900' }} />
          Amazon Research
        </h1>
        <p className="page-subtitle">Produktrecherche und Marktanalyse für Amazon</p>
      </div>

      {/* Search Section */}
      <div className="search-section">
        <h2 className="search-header">Produktsuche</h2>
        
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <select 
            className="search-input" 
            style={{ width: '200px' }}
            value={searchType}
            onChange={(e) => setSearchType(e.target.value)}
          >
            <option value="keyword">Keyword</option>
            <option value="asin">ASIN</option>
            <option value="category">Kategorie</option>
            <option value="bestsellers">Bestseller</option>
          </select>
          
          <input
            type="text"
            className="search-input"
            placeholder={searchType === 'asin' ? 'B08N5WRWNW' : 'z.B. iPhone Hülle, Yoga Matte...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && searchProducts()}
            style={{ flex: 1 }}
          />
          
          <button 
            className="btn btn-primary"
            onClick={searchProducts}
            disabled={loading}
          >
            {loading ? (
              <span className="loading-spinner">Suche läuft...</span>
            ) : (
              <>
                <FiSearch />
                Suchen
              </>
            )}
          </button>
        </div>

        {/* Filters */}
        <div className="filters-row" style={{ 
          display: 'flex', 
          gap: '1rem', 
          padding: '1rem', 
          background: 'rgba(255,255,255,0.03)', 
          borderRadius: '8px',
          marginBottom: '1rem'
        }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Min Preis (€)</label>
            <input
              type="number"
              className="search-input"
              style={{ width: '100px' }}
              value={filters.minPrice}
              onChange={(e) => setFilters({...filters, minPrice: e.target.value})}
            />
          </div>
          
          <div>
            <label style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Max Preis (€)</label>
            <input
              type="number"
              className="search-input"
              style={{ width: '100px' }}
              value={filters.maxPrice}
              onChange={(e) => setFilters({...filters, maxPrice: e.target.value})}
            />
          </div>
          
          <div>
            <label style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Min Rating</label>
            <input
              type="number"
              className="search-input"
              style={{ width: '100px' }}
              min="1"
              max="5"
              step="0.5"
              value={filters.minRating}
              onChange={(e) => setFilters({...filters, minRating: e.target.value})}
            />
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              id="primeOnly"
              checked={filters.primeOnly}
              onChange={(e) => setFilters({...filters, primeOnly: e.target.checked})}
            />
            <label htmlFor="primeOnly">Nur Prime</label>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              id="inStock"
              checked={filters.inStock}
              onChange={(e) => setFilters({...filters, inStock: e.target.checked})}
            />
            <label htmlFor="inStock">Nur verfügbar</label>
          </div>
        </div>

        {error && (
          <div className="error-message" style={{ color: '#ff4444', marginBottom: '1rem' }}>
            {error}
          </div>
        )}
      </div>

      {/* Results Section */}
      {products.length > 0 && (
        <div className="search-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 className="search-header">
              Suchergebnisse ({products.length} Produkte)
            </h2>
            <button className="btn btn-secondary" onClick={exportToCSV}>
              <FiDownload />
              CSV Export
            </button>
          </div>

          <div className="products-grid" style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: '1rem'
          }}>
            {products.map((product, index) => (
              <ProductCard 
                key={product.asin || index} 
                product={product}
                onAnalyze={() => analyzeProduct(product.asin)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Recent Searches */}
      {savedSearches.length > 0 && (
        <div className="search-section">
          <h2 className="search-header">Letzte Suchen</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {savedSearches.slice(0, 10).map((search) => (
              <button
                key={search.id}
                className="tag-button"
                onClick={() => {
                  setSearchQuery(search.query);
                  setSearchType(search.type);
                }}
                style={{
                  padding: '0.5rem 1rem',
                  background: 'rgba(255,153,0,0.1)',
                  border: '1px solid rgba(255,153,0,0.3)',
                  borderRadius: '20px',
                  color: '#FF9900',
                  cursor: 'pointer'
                }}
              >
                {search.query} ({search.resultCount})
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Product Card Component
function ProductCard({ product, onAnalyze }) {
  return (
    <div className="video-card" style={{ 
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '12px',
      overflow: 'hidden'
    }}>
      {/* Product Image */}
      {product.imageUrl && (
        <div style={{ 
          height: '200px', 
          background: `url(${product.imageUrl}) center/contain no-repeat`,
          backgroundColor: 'white'
        }} />
      )}
      
      {/* Product Info */}
      <div style={{ padding: '1rem' }}>
        <h3 style={{ 
          fontSize: '0.9rem', 
          marginBottom: '0.5rem',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical'
        }}>
          {product.title}
        </h3>
        
        {/* Price and Rating */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
          <span style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#FF9900' }}>
            {product.price || 'N/A'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <FiStar style={{ color: '#FFA500' }} />
            <span>{product.rating || 'N/A'}</span>
            <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>
              ({product.reviewsCount || 0})
            </span>
          </div>
        </div>
        
        {/* Badges */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
          {product.isPrime && (
            <span className="badge" style={{ 
              background: 'rgba(0,168,225,0.2)', 
              color: '#00A8E1',
              padding: '0.25rem 0.5rem',
              borderRadius: '4px',
              fontSize: '0.7rem'
            }}>
              PRIME
            </span>
          )}
          {product.isBestseller && (
            <span className="badge" style={{ 
              background: 'rgba(255,153,0,0.2)', 
              color: '#FF9900',
              padding: '0.25rem 0.5rem',
              borderRadius: '4px',
              fontSize: '0.7rem'
            }}>
              BESTSELLER
            </span>
          )}
        </div>
        
        {/* Actions */}
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button 
            className="btn btn-secondary"
            style={{ flex: 1, fontSize: '0.8rem' }}
            onClick={onAnalyze}
          >
            <FiTrendingUp />
            Analysieren
          </button>
          <a 
            href={product.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
            style={{ flex: 1, fontSize: '0.8rem', textDecoration: 'none', textAlign: 'center' }}
          >
            <FiExternalLink />
            Amazon
          </a>
        </div>
      </div>
    </div>
  );
}

export default AmazonResearch;