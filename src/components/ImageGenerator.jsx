import { useState } from 'react';
import { FiImage, FiDownload, FiRefreshCw, FiCopy, FiSettings } from 'react-icons/fi';
import { MdAutoAwesome } from 'react-icons/md';
import axios from 'axios';

function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState([]);
  const [error, setError] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [referenceImage, setReferenceImage] = useState(null);
  const [referenceImagePreview, setReferenceImagePreview] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedModel, setSelectedModel] = useState('seedream4');
  const [settings, setSettings] = useState({
    width: 2048,
    height: 2048
  });

  const models = [
    { id: 'seedream4', name: 'Seedream 4', provider: 'ByteDance', badge: '🚀 Schnell' },
    { id: 'gemini-flash', name: 'Gemini 2.5 Flash Image', provider: 'Google', badge: '✨ Neu' }
  ];

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('Bitte gib einen Prompt ein');
      return;
    }

    setIsGenerating(true);
    setError('');
    setGeneratedImages([]);

    try {
      const endpoint = selectedModel === 'gemini-flash'
        ? 'http://localhost:3001/api/gemini/generate'
        : 'http://localhost:3001/api/replicate/generate';

      const response = await axios.post(endpoint, {
        prompt: prompt.trim(),
        negative_prompt: negativePrompt.trim(),
        image_input: referenceImage,
        model: selectedModel,
        ...settings
      });

      if (response.data.outputs && response.data.outputs.length > 0) {
        setGeneratedImages(response.data.outputs);
      } else {
        setError('Keine Bilder generiert');
      }
    } catch (err) {
      console.error('Generation error:', err);
      setError(err.response?.data?.error || 'Fehler beim Generieren der Bilder');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (imageUrl, index) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `seedream-${Date.now()}-${index + 1}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  const copyPrompt = () => {
    navigator.clipboard.writeText(prompt);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    processImageFile(file);
  };

  const processImageFile = (file) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          // Create canvas for compression
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');

          // Calculate new dimensions (max 1024px)
          const maxSize = 1024;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxSize) {
              height = (height * maxSize) / width;
              width = maxSize;
            }
          } else {
            if (height > maxSize) {
              width = (width * maxSize) / height;
              height = maxSize;
            }
          }

          canvas.width = width;
          canvas.height = height;

          // Draw and compress
          ctx.drawImage(img, 0, 0, width, height);

          // Convert to base64 with compression
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);

          setReferenceImage(compressedBase64);
          setReferenceImagePreview(compressedBase64);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    const imageFile = files.find(file => file.type.startsWith('image/'));

    if (imageFile) {
      processImageFile(imageFile);
    } else {
      setError('Bitte nur Bilddateien hochladen');
      setTimeout(() => setError(''), 3000);
    }
  };

  const clearReferenceImage = () => {
    setReferenceImage(null);
    setReferenceImagePreview(null);
    const fileInput = document.getElementById('image-upload');
    if (fileInput) fileInput.value = '';
  };

  const presetPrompts = [
    "A serene Japanese garden with cherry blossoms, koi pond, traditional bridge, soft morning light",
    "Futuristic cityscape at sunset, flying cars, neon lights, cyberpunk aesthetic, highly detailed",
    "Portrait of a mystical forest fairy, ethereal glow, butterfly wings, magical atmosphere",
    "Abstract art explosion, vibrant colors, fluid dynamics, modern art style",
    "Steampunk mechanical dragon, brass and copper details, Victorian era, intricate gears",
    "Northern lights over snowy mountains, starry night sky, reflection in frozen lake"
  ];

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">
          <MdAutoAwesome style={{ marginRight: '0.5rem', color: '#ff6b6b' }} />
          AI Bildgenerator
        </h1>
        <p className="page-subtitle">Erstelle 4 einzigartige Bilder mit KI-Modellen</p>
      </div>

      <div className="search-section">
        <h2 className="search-header">Modell auswählen</h2>

        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '1rem'
          }}>
            {models.map(model => (
              <div
                key={model.id}
                onClick={() => setSelectedModel(model.id)}
                style={{
                  padding: '1rem',
                  borderRadius: '12px',
                  border: `2px solid ${selectedModel === model.id ? '#ff6b6b' : 'rgba(255,255,255,0.2)'}`,
                  background: selectedModel === model.id ? 'rgba(255, 107, 107, 0.1)' : 'rgba(255,255,255,0.05)',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', color: '#fff' }}>{model.name}</h3>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>
                      {model.provider}
                    </p>
                  </div>
                  <span style={{
                    background: selectedModel === model.id ? '#ff6b6b' : 'rgba(255,255,255,0.1)',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    color: selectedModel === model.id ? '#fff' : 'rgba(255,255,255,0.7)'
                  }}>
                    {model.badge}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <h2 className="search-header">Prompt eingeben</h2>

        {/* Reference Image Upload with Drag & Drop */}
        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{
            display: 'block',
            marginBottom: '0.5rem',
            color: 'rgba(255,255,255,0.7)',
            fontSize: '14px'
          }}>
            Referenzbild (Optional)
          </label>

          {!referenceImagePreview ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              style={{
                border: `2px dashed ${isDragging ? '#ff6b6b' : 'rgba(255,255,255,0.3)'}`,
                borderRadius: '12px',
                padding: '2rem',
                textAlign: 'center',
                background: isDragging ? 'rgba(255, 107, 107, 0.1)' : 'rgba(255,255,255,0.05)',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onClick={() => document.getElementById('image-upload').click()}
            >
              <input
                id="image-upload"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
              <FiImage style={{ fontSize: '48px', color: '#ff6b6b', marginBottom: '1rem' }} />
              <p style={{ fontSize: '16px', marginBottom: '0.5rem', color: 'rgba(255,255,255,0.9)' }}>
                Bild hierher ziehen
              </p>
              <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.5)' }}>
                oder klicken zum Auswählen
              </p>
            </div>
          ) : (
            <div style={{
              position: 'relative',
              borderRadius: '12px',
              overflow: 'hidden',
              background: 'rgba(255,255,255,0.05)'
            }}>
              <img
                src={referenceImagePreview}
                alt="Reference"
                style={{
                  width: '100%',
                  maxHeight: '300px',
                  objectFit: 'contain',
                  display: 'block'
                }}
              />
              <div style={{
                position: 'absolute',
                top: '10px',
                right: '10px',
                display: 'flex',
                gap: '0.5rem'
              }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => document.getElementById('image-upload').click()}
                  style={{
                    background: 'rgba(0,0,0,0.7)',
                    backdropFilter: 'blur(10px)',
                    border: 'none'
                  }}
                >
                  <FiImage />
                  Ändern
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={clearReferenceImage}
                  style={{
                    background: 'rgba(255, 59, 48, 0.7)',
                    backdropFilter: 'blur(10px)',
                    border: 'none'
                  }}
                >
                  <FiRefreshCw />
                  Entfernen
                </button>
              </div>
              <input
                id="image-upload"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
            </div>
          )}

          {referenceImagePreview && (
            <p style={{
              fontSize: '12px',
              color: 'rgba(255,255,255,0.5)',
              marginTop: '0.5rem'
            }}>
              {selectedModel === 'gemini-flash'
                ? 'Referenzbilder werden von Gemini noch nicht unterstützt'
                : 'Das Bild wird als Stilreferenz für die Generierung verwendet'}
            </p>
          )}
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <textarea
            className="search-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Beschreibe das Bild, das du erstellen möchtest..."
            style={{
              width: '100%',
              minHeight: '100px',
              resize: 'vertical',
              fontFamily: 'inherit',
              fontSize: '14px',
              padding: '12px'
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim()}
          >
            {isGenerating ? (
              <>
                <FiRefreshCw className="spinning" />
                Generiere...
              </>
            ) : (
              <>
                <FiImage />
                Generiere 4 Bilder
              </>
            )}
          </button>

          <button
            className="btn btn-secondary"
            onClick={copyPrompt}
            disabled={!prompt.trim()}
          >
            <FiCopy />
            Prompt kopieren
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            <FiSettings />
            {showAdvanced ? 'Einfach' : 'Erweitert'}
          </button>
        </div>

        {showAdvanced && (
          <div className="advanced-settings" style={{
            background: 'rgba(255,255,255,0.05)',
            padding: '1rem',
            borderRadius: '8px',
            marginBottom: '1rem'
          }}>
            <h3 style={{ marginBottom: '1rem', color: '#ff6b6b' }}>Erweiterte Einstellungen</h3>

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '14px' }}>
                Negativer Prompt (was vermieden werden soll)
              </label>
              <textarea
                className="search-input"
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                placeholder="z.B. blurry, low quality, distorted..."
                style={{
                  width: '100%',
                  minHeight: '60px',
                  fontSize: '14px'
                }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '14px' }}>
                  Breite: {settings.width}px
                </label>
                <input
                  type="range"
                  min="1024"
                  max="4096"
                  step="64"
                  value={settings.width}
                  onChange={(e) => setSettings({...settings, width: parseInt(e.target.value)})}
                  style={{ width: '100%' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '14px' }}>
                  Höhe: {settings.height}px
                </label>
                <input
                  type="range"
                  min="1024"
                  max="4096"
                  step="64"
                  value={settings.height}
                  onChange={(e) => setSettings({...settings, height: parseInt(e.target.value)})}
                  style={{ width: '100%' }}
                />
              </div>
            </div>
          </div>
        )}

        <div style={{ marginBottom: '1rem' }}>
          <h3 style={{ marginBottom: '0.5rem', fontSize: '14px', color: 'rgba(255,255,255,0.7)' }}>
            Beispiel-Prompts:
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {presetPrompts.map((preset, index) => (
              <button
                key={index}
                className="btn btn-secondary"
                onClick={() => setPrompt(preset)}
                style={{
                  fontSize: '12px',
                  padding: '6px 12px',
                  maxWidth: '200px',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap'
                }}
                title={preset}
              >
                {preset.substring(0, 30)}...
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div style={{
          background: 'rgba(255, 59, 48, 0.1)',
          border: '1px solid #ff3b30',
          padding: '1rem',
          borderRadius: '8px',
          marginBottom: '1rem'
        }}>
          <p style={{ color: '#ff3b30', margin: 0 }}>{error}</p>
        </div>
      )}

      {isGenerating && (
        <div className="search-section" style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ margin: '2rem auto' }}></div>
          <p style={{ color: 'rgba(255,255,255,0.7)' }}>
            Generiere 4 einzigartige Bilder mit {models.find(m => m.id === selectedModel)?.name}... Dies kann 20-40 Sekunden dauern.
          </p>
        </div>
      )}

      {generatedImages.length > 0 && (
        <div className="search-section">
          <h2 className="search-header">Generierte Bilder</h2>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
            gap: '1rem'
          }}>
            {generatedImages.map((imageUrl, index) => (
              <div key={index} className="video-card" style={{ position: 'relative' }}>
                <img
                  src={imageUrl}
                  alt={`Generated ${index + 1}`}
                  style={{
                    width: '100%',
                    height: 'auto',
                    borderRadius: '8px'
                  }}
                />
                <button
                  className="btn btn-primary"
                  onClick={() => handleDownload(imageUrl, index)}
                  style={{
                    position: 'absolute',
                    top: '10px',
                    right: '10px',
                    padding: '8px',
                    borderRadius: '50%',
                    background: 'rgba(0,0,0,0.7)',
                    border: 'none'
                  }}
                  title="Download"
                >
                  <FiDownload />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <style jsx>{`
        .spinning {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .spinner {
          width: 40px;
          height: 40px;
          border: 4px solid rgba(255,255,255,0.1);
          border-top: 4px solid #ff6b6b;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}

export default ImageGenerator;