import express from 'express';
import cors from 'cors';
import axios from 'axios';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// API Token from environment variables
const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN || 'your-apify-token';
const AMAZON_ACTOR_ID = process.env.AMAZON_ACTOR_ID || 'BG3WDrGdteHgZgbPK';

// Search endpoint
app.post('/api/tiktok/search', async (req, res) => {
  try {
    const { searchType, searchQuery, offset = 0, limit = 40 } = req.body;
    
    console.log(`Searching ${searchType}: ${searchQuery} (offset: ${offset}, limit: ${limit})`);
    
    // Start Apify actor run
    const runResponse = await axios.post(
      'https://api.apify.com/v2/acts/GdWCkxBtKWOsKjdch/runs',
      searchType === 'hashtag' 
        ? { hashtags: [searchQuery], resultsPerPage: limit, offset: offset }
        : { profiles: [searchQuery], resultsPerPage: limit, offset: offset },
      {
        headers: {
          'Authorization': `Bearer ${APIFY_API_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const runId = runResponse.data.data.id;
    console.log(`Started run: ${runId}`);
    
    // Poll for completion
    let attempts = 0;
    while (attempts < 30) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const statusResponse = await axios.get(
        `https://api.apify.com/v2/acts/GdWCkxBtKWOsKjdch/runs/${runId}`,
        {
          headers: {
            'Authorization': `Bearer ${APIFY_API_TOKEN}`
          }
        }
      );

      console.log(`Status: ${statusResponse.data.data.status}`);

      if (statusResponse.data.data.status === 'SUCCEEDED') {
        // Get the dataset ID
        const datasetId = statusResponse.data.data.defaultDatasetId;
        console.log(`Dataset ID: ${datasetId}`);
        
        // Try different endpoints
        let resultsResponse;
        try {
          // Try the dataset endpoint directly
          resultsResponse = await axios.get(
            `https://api.apify.com/v2/datasets/${datasetId}/items`,
            {
              headers: {
                'Authorization': `Bearer ${APIFY_API_TOKEN}`
              }
            }
          );
        } catch (datasetError) {
          console.log('Dataset endpoint failed, trying actor run endpoint...');
          // Fallback to actor run endpoint
          resultsResponse = await axios.get(
            `https://api.apify.com/v2/actor-runs/${runId}/dataset/items`,
            {
              headers: {
                'Authorization': `Bearer ${APIFY_API_TOKEN}`
              }
            }
          );
        }
        
        // Transform the flat format to nested format
        const videos = (resultsResponse.data || []).map(item => {
          // Check if it's already in the correct format
          if (item.id && item.authorMeta && typeof item.authorMeta === 'object') {
            return item; // Already correct format
          }
          
          // Transform flat format to nested
          return {
            id: item.webVideoUrl ? item.webVideoUrl.split('/').pop() : Math.random().toString(),
            text: item.text || '',
            createTime: new Date(item.createTimeISO).getTime() / 1000,
            authorMeta: {
              avatar: item['authorMeta.avatar'] || '',
              name: item['authorMeta.name'] || '',
              nickName: item['authorMeta.name'] || '',
              signature: item['authorMeta.signature'] || '',
              verified: item['authorMeta.verified'] || false
            },
            musicMeta: {
              musicName: item['musicMeta.musicName'] || 'original sound',
              musicAuthor: item['musicMeta.musicAuthor'] || '',
              musicOriginal: item['musicMeta.musicOriginal'] || false
            },
            covers: {
              default: (() => {
                // Try to get cover from API response first
                if (item.videoMeta?.coverUrl) return item.videoMeta.coverUrl;
                if (item['videoMeta.coverUrl']) return item['videoMeta.coverUrl'];
                if (item.thumbnailUrl) return item.thumbnailUrl;
                if (item.covers?.default) return item.covers.default;
                
                // If we have a video URL, try to construct thumbnail URL
                if (item.webVideoUrl) {
                  const videoId = item.id || item.webVideoUrl.split('/').pop();
                  // Try multiple CDN patterns through proxy
                  const cdnUrl = `https://p16-sign-sg.tiktokcdn.com/tos-alisg-p-0037/~tiktok-obj/${videoId}~tplv-dmt-logom:tos-alisg-i-0000/${videoId}~c5_720x720.jpeg`;
                  return `http://localhost:3001/api/proxy/image?url=${encodeURIComponent(cdnUrl)}`;
                }
                
                // Fallback to avatar through proxy if available
                if (item['authorMeta.avatar']) {
                  return `http://localhost:3001/api/proxy/image?url=${encodeURIComponent(item['authorMeta.avatar'])}`;
                }
                
                return '';
              })(),
              origin: item.videoMeta?.cover || item['videoMeta.cover'] || item.thumbnailUrl || item['authorMeta.avatar'] || '',
              dynamic: item.videoMeta?.dynamicCover || item['videoMeta.dynamicCover'] || item['authorMeta.avatar'] || ''
            },
            videoUrl: item.webVideoUrl || '',
            videoMeta: {
              duration: item['videoMeta.duration'] || 0,
              height: 1920,
              width: 1080
            },
            diggCount: item.diggCount || 0,
            shareCount: item.shareCount || 0,
            playCount: item.playCount || 0,
            commentCount: item.commentCount || 0,
            collectCount: item.collectCount || 0,
            hashtags: []
          };
        });
        
        console.log(`Found ${videos.length} videos`);
        res.json(videos);
        return;
      } else if (statusResponse.data.data.status === 'FAILED') {
        throw new Error('Scraping failed');
      }
      
      attempts++;
    }
    
    throw new Error('Timeout');
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Single video endpoint
app.post('/api/tiktok/video', async (req, res) => {
  try {
    const { videoUrl, videoId, username } = req.body;
    
    console.log(`Fetching video: ${videoId} from @${username}`);
    
    // Start Apify actor run for single video - use directUrls instead of postURLs
    const runResponse = await axios.post(
      'https://api.apify.com/v2/acts/GdWCkxBtKWOsKjdch/runs',
      { 
        directUrls: [videoUrl],
        resultsPerPage: 1
      },
      {
        headers: {
          'Authorization': `Bearer ${APIFY_API_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const runId = runResponse.data.data.id;
    console.log(`Started run: ${runId} for single video`);
    
    // Poll for completion
    let attempts = 0;
    while (attempts < 30) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const statusResponse = await axios.get(
        `https://api.apify.com/v2/acts/GdWCkxBtKWOsKjdch/runs/${runId}`,
        {
          headers: {
            'Authorization': `Bearer ${APIFY_API_TOKEN}`
          }
        }
      );

      console.log(`Status: ${statusResponse.data.data.status}`);

      if (statusResponse.data.data.status === 'SUCCEEDED') {
        const datasetId = statusResponse.data.data.defaultDatasetId;
        
        // Get video data
        const resultsResponse = await axios.get(
          `https://api.apify.com/v2/datasets/${datasetId}/items`,
          {
            headers: {
              'Authorization': `Bearer ${APIFY_API_TOKEN}`
            }
          }
        );
        
        // Transform and return first video
        const videoData = resultsResponse.data[0];
        if (videoData) {
          // Check if already in correct format
          if (videoData.id && videoData.authorMeta && typeof videoData.authorMeta === 'object') {
            res.json(videoData);
          } else {
            // Transform flat format
            const transformed = {
              id: videoId || videoData.webVideoUrl?.split('/').pop() || Math.random().toString(),
              text: videoData.text || '',
              createTime: videoData.createTimeISO ? new Date(videoData.createTimeISO).getTime() / 1000 : Date.now() / 1000,
              authorMeta: {
                avatar: videoData['authorMeta.avatar'] || '',
                name: videoData['authorMeta.name'] || username || '',
                nickName: videoData['authorMeta.name'] || username || '',
                signature: videoData['authorMeta.signature'] || '',
                verified: videoData['authorMeta.verified'] || false
              },
              musicMeta: {
                musicName: videoData['musicMeta.musicName'] || 'original sound',
                musicAuthor: videoData['musicMeta.musicAuthor'] || '',
                musicOriginal: videoData['musicMeta.musicOriginal'] || false
              },
              covers: {
                default: videoData.videoMeta?.coverUrl || videoData['videoMeta.coverUrl'] || videoData.thumbnailUrl || (videoId ? `http://localhost:3001/api/proxy/image?url=${encodeURIComponent(`https://p16-sign-sg.tiktokcdn.com/obj/tos-alisg-p-0037/~tiktok-obj/image/${videoId}_cover.jpeg`)}` : videoData['authorMeta.avatar']) || '',
                origin: videoData.videoMeta?.cover || videoData['videoMeta.cover'] || videoData.thumbnailUrl || videoData['authorMeta.avatar'] || '',
                dynamic: videoData.videoMeta?.dynamicCover || videoData['videoMeta.dynamicCover'] || videoData['authorMeta.avatar'] || ''
              },
              videoUrl: videoUrl,
              videoMeta: {
                duration: videoData['videoMeta.duration'] || 0,
                height: 1920,
                width: 1080
              },
              diggCount: videoData.diggCount || 0,
              shareCount: videoData.shareCount || 0,
              playCount: videoData.playCount || 0,
              commentCount: videoData.commentCount || 0,
              collectCount: videoData.collectCount || 0,
              hashtags: videoData.hashtags || []
            };
            res.json(transformed);
          }
        } else {
          res.status(404).json({ error: 'Video nicht gefunden' });
        }
        return;
      } else if (statusResponse.data.data.status === 'FAILED') {
        throw new Error('Video konnte nicht geladen werden');
      }
      
      attempts++;
    }
    
    throw new Error('Timeout beim Laden des Videos');
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: '🎬 TikTok API Backend',
    endpoints: {
      search: 'POST /api/tiktok/search',
      video: 'POST /api/tiktok/video',
      health: 'GET /health'
    }
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Image proxy endpoint
app.get('/api/proxy/image', async (req, res) => {
  try {
    const imageUrl = req.query.url;
    
    if (!imageUrl) {
      return res.status(400).json({ error: 'No image URL provided' });
    }

    console.log('Proxying image:', imageUrl);

    // Fetch image from TikTok CDN
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Referer': 'https://www.tiktok.com/',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      },
      timeout: 10000
    });

    // Set appropriate headers
    const contentType = response.headers['content-type'] || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 24 hours
    res.setHeader('Access-Control-Allow-Origin', '*');
    
    // Send image
    res.send(Buffer.from(response.data));
  } catch (error) {
    console.error('Proxy error for URL:', imageUrl);
    console.error('Error details:', error.message);
    
    // Try to send a default placeholder image
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(`<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
      <rect width="400" height="400" fill="#1a1a1a"/>
      <text x="200" y="200" font-family="Arial" font-size="20" fill="#666" text-anchor="middle">No Preview</text>
    </svg>`);
  }
});

// TikTok embed endpoint for videos
app.get('/api/proxy/video-embed/:videoId', async (req, res) => {
  try {
    const { videoId } = req.params;
    const username = req.query.username;
    
    if (!videoId || !username) {
      return res.status(400).json({ error: 'Video ID and username required' });
    }

    // Create TikTok embed HTML
    const embedHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { margin: 0; padding: 0; background: #000; display: flex; justify-content: center; align-items: center; height: 100vh; }
          .video-container { width: 100%; max-width: 400px; }
          iframe { width: 100%; height: 700px; border: none; }
        </style>
      </head>
      <body>
        <div class="video-container">
          <blockquote class="tiktok-embed" cite="https://www.tiktok.com/@${username}/video/${videoId}" data-video-id="${videoId}" style="max-width: 605px;min-width: 325px;">
            <section></section>
          </blockquote>
          <script async src="https://www.tiktok.com/embed.js"></script>
        </div>
      </body>
      </html>
    `;
    
    res.setHeader('Content-Type', 'text/html');
    res.send(embedHtml);
  } catch (error) {
    console.error('Video embed error:', error.message);
    res.status(500).json({ error: 'Failed to create video embed' });
  }
});

// Amazon Search endpoint
app.post('/api/amazon/search', async (req, res) => {
  try {
    const { searchType, query, filters, limit = 50 } = req.body;
    
    console.log(`Searching Amazon ${searchType}: ${query}`);
    
    // Build input based on search type
    let actorInput = {
      maxResults: limit,
      country: 'DE', // Germany
      language: 'de'
    };
    
    switch(searchType) {
      case 'keyword':
        actorInput.searchKeywords = [query];
        break;
      case 'asin':
        actorInput.asins = [query];
        break;
      case 'category':
        actorInput.categoryUrls = [`https://www.amazon.de/s?k=${encodeURIComponent(query)}`];
        break;
      case 'bestsellers':
        actorInput.startUrls = ['https://www.amazon.de/gp/bestsellers'];
        break;
      default:
        actorInput.searchKeywords = [query];
    }
    
    // Apply filters
    if (filters.minPrice) actorInput.minPrice = parseFloat(filters.minPrice);
    if (filters.maxPrice) actorInput.maxPrice = parseFloat(filters.maxPrice);
    if (filters.minRating) actorInput.minRating = parseFloat(filters.minRating);
    if (filters.primeOnly) actorInput.prime = true;
    
    // Start Apify actor run
    const runResponse = await axios.post(
      `https://api.apify.com/v2/acts/${AMAZON_ACTOR_ID}/runs`,
      actorInput,
      {
        headers: {
          'Authorization': `Bearer ${APIFY_API_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const runId = runResponse.data.data.id;
    console.log(`Started Amazon scraper run: ${runId}`);
    
    // Poll for completion
    let attempts = 0;
    while (attempts < 30) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const statusResponse = await axios.get(
        `https://api.apify.com/v2/acts/${AMAZON_ACTOR_ID}/runs/${runId}`,
        {
          headers: {
            'Authorization': `Bearer ${APIFY_API_TOKEN}`
          }
        }
      );

      console.log(`Status: ${statusResponse.data.data.status}`);

      if (statusResponse.data.data.status === 'SUCCEEDED') {
        const datasetId = statusResponse.data.data.defaultDatasetId;
        
        // Get results
        const resultsResponse = await axios.get(
          `https://api.apify.com/v2/datasets/${datasetId}/items`,
          {
            headers: {
              'Authorization': `Bearer ${APIFY_API_TOKEN}`
            }
          }
        );
        
        // Transform data
        const products = (resultsResponse.data || []).map(item => ({
          asin: item.asin || item.ASIN,
          title: item.title || item.name,
          price: item.price || item.currentPrice,
          rating: item.rating || item.stars,
          reviewsCount: item.reviewsCount || item.reviews,
          imageUrl: item.image || item.imageUrl || item.thumbnailImage,
          url: item.url || `https://www.amazon.de/dp/${item.asin}`,
          isPrime: item.isPrime || false,
          isBestseller: item.isBestseller || false,
          description: item.description || '',
          inStock: item.availability !== 'out of stock'
        }));
        
        console.log(`Found ${products.length} products`);
        res.json(products);
        return;
      } else if (statusResponse.data.data.status === 'FAILED') {
        throw new Error('Amazon scraping failed');
      }
      
      attempts++;
    }
    
    throw new Error('Timeout');
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Replicate Seedream 4 Image Generation endpoint
app.post('/api/replicate/generate', async (req, res) => {
  try {
    const {
      prompt,
      negative_prompt = '',
      width = 1024,
      height = 1024,
      image_input = null,
      num_inference_steps = 30,
      guidance_scale = 7.5,
      seed = null
    } = req.body;

    console.log(`Generating 4 images with Seedream 4: ${prompt}`);

    // Replicate API token from environment variable
    const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN || 'your-replicate-token';

    // Start 4 parallel predictions for 4 images
    const predictionPromises = [];

    for (let i = 0; i < 4; i++) {
      const promise = axios.post(
        'https://api.replicate.com/v1/predictions',
        {
          version: '254faac883c3a411e95cc95d0fb02274a81e388aaa4394b3ce5b7d2a9f7a6569',
          input: {
            prompt: prompt,
            max_images: 1, // Generate 1 image per request
            size: 'custom', // Use custom size
            width: width,
            height: height,
            ...(image_input && { image_input: [image_input] })
          }
        },
        {
          headers: {
            'Authorization': `Token ${REPLICATE_API_TOKEN}`,
            'Content-Type': 'application/json'
          }
        }
      );
      predictionPromises.push(promise);
    }

    // Wait for all predictions to start
    const predictions = await Promise.all(predictionPromises);
    const predictionIds = predictions.map(p => p.data.id);
    console.log(`Started 4 predictions: ${predictionIds.join(', ')}`);

    // Poll all predictions and collect outputs
    const allOutputs = [];

    for (let i = 0; i < predictionIds.length; i++) {
      const predictionId = predictionIds[i];
      let attempts = 0;

      while (attempts < 60) { // Max 60 attempts (2 minutes)
        await new Promise(resolve => setTimeout(resolve, 2000));

        const statusResponse = await axios.get(
          `https://api.replicate.com/v1/predictions/${predictionId}`,
          {
            headers: {
              'Authorization': `Token ${REPLICATE_API_TOKEN}`
            }
          }
        );

        console.log(`Status for prediction ${i + 1}: ${statusResponse.data.status}`);

        if (statusResponse.data.status === 'succeeded') {
          const output = Array.isArray(statusResponse.data.output)
            ? statusResponse.data.output[0]
            : statusResponse.data.output;

          if (output) {
            allOutputs.push(output);
          }
          break;
        } else if (statusResponse.data.status === 'failed') {
          console.error(`Prediction ${predictionId} failed`);
          break;
        }

        attempts++;
      }
    }

    if (allOutputs.length === 0) {
      throw new Error('No images were generated');
    }

    console.log(`Generated ${allOutputs.length} images`);

    res.json({
      outputs: allOutputs,
      prompt: prompt,
      predictionIds: predictionIds
    });
    return;
  } catch (error) {
    console.error('Replicate error:', error.message);
    if (error.response) {
      console.error('API response:', error.response.data);
    }
    res.status(500).json({ error: error.message });
  }
});

// Google Gemini Image Generation endpoint (using Gemini 2.5 Flash Image Preview)
app.post('/api/gemini/generate', async (req, res) => {
  try {
    const {
      prompt,
      width = 1024,
      height = 1024,
      image_input
    } = req.body;

    console.log(`Generating images with Gemini 2.5 Flash: ${prompt}`);

    // Google API Key (should be from env variable)
    const GOOGLE_API_KEY = 'AIzaSyBXi1pTFdjSwB0mxYSDCpn2zDBzFEfRqy8'; // You need to add your Google API key

    // Generate 4 images using Gemini 2.5 Flash Image Preview
    const imagePromises = [];

    for (let i = 0; i < 4; i++) {
      // Create the request with proper format for Gemini
      const contents = [];

      // Add text prompt with variation
      contents.push({
        parts: [{
          text: `Generate an image: ${prompt}. Make this variation ${i + 1} unique while keeping the same theme. Create a ${width}x${height} pixel image.`
        }]
      });

      // Add reference image if provided
      if (image_input) {
        // Extract base64 data from data URL
        const base64Data = image_input.replace(/^data:image\/\w+;base64,/, '');
        contents.push({
          parts: [{
            inline_data: {
              mime_type: "image/jpeg",
              data: base64Data
            }
          }, {
            text: "Use this image as reference for style and composition"
          }]
        });
      }

      const requestBody = {
        contents: contents,
        generationConfig: {
          temperature: 0.9,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 8192,
        }
      };

      const promise = axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${GOOGLE_API_KEY}`,
        requestBody,
        {
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );
      imagePromises.push(promise);
    }

    try {
      const responses = await Promise.all(imagePromises);
      const outputs = [];

      for (const response of responses) {
        if (response.data && response.data.candidates && response.data.candidates[0]) {
          const candidate = response.data.candidates[0];
          // Look for generated image in the response
          if (candidate.content && candidate.content.parts) {
            for (const part of candidate.content.parts) {
              if (part.inline_data && part.inline_data.data) {
                // Convert base64 to URL format
                const imageUrl = `data:${part.inline_data.mime_type || 'image/png'};base64,${part.inline_data.data}`;
                outputs.push(imageUrl);
                break; // Only take first image from each response
              }
            }
          }
        }
      }

      if (outputs.length === 0) {
        throw new Error('No images were generated');
      }

      console.log(`Generated ${outputs.length} images with Gemini 2.5 Flash`);

      res.json({
        outputs: outputs,
        prompt: prompt,
        model: 'gemini-flash-image'
      });
    } catch (apiError) {
      console.error('Gemini API error:', apiError.response?.data || apiError.message);
      throw apiError;
    }
  } catch (error) {
    console.error('Gemini generation error:', error.message);
    res.status(500).json({
      error: `Fehler beim Generieren der Bilder: ${error.message}`,
      details: error.response?.data || error.message
    });
  }
});

// Amazon Product Analysis endpoint
app.post('/api/amazon/analyze', async (req, res) => {
  try {
    const { asin, includeReviews = false } = req.body;
    
    console.log(`Analyzing product: ${asin}`);
    
    const actorInput = {
      asins: [asin],
      maxResults: 1,
      country: 'DE',
      language: 'de',
      includeDescription: true,
      includeReviews: includeReviews
    };
    
    // Start Apify actor run
    const runResponse = await axios.post(
      `https://api.apify.com/v2/acts/${AMAZON_ACTOR_ID}/runs`,
      actorInput,
      {
        headers: {
          'Authorization': `Bearer ${APIFY_API_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const runId = runResponse.data.data.id;
    
    // Poll for completion
    let attempts = 0;
    while (attempts < 30) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const statusResponse = await axios.get(
        `https://api.apify.com/v2/acts/${AMAZON_ACTOR_ID}/runs/${runId}`,
        {
          headers: {
            'Authorization': `Bearer ${APIFY_API_TOKEN}`
          }
        }
      );

      if (statusResponse.data.data.status === 'SUCCEEDED') {
        const datasetId = statusResponse.data.data.defaultDatasetId;
        
        const resultsResponse = await axios.get(
          `https://api.apify.com/v2/datasets/${datasetId}/items`,
          {
            headers: {
              'Authorization': `Bearer ${APIFY_API_TOKEN}`
            }
          }
        );
        
        res.json(resultsResponse.data[0] || {});
        return;
      } else if (statusResponse.data.data.status === 'FAILED') {
        throw new Error('Product analysis failed');
      }
      
      attempts++;
    }
    
    throw new Error('Timeout');
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log('📱 Ready to fetch TikTok videos!');
  console.log('📦 Amazon Research API ready!');
});