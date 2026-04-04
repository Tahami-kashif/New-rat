import axios from 'axios';

async function testSearch() {
  const res = await axios.get('https://html.duckduckgo.com/html/?q=qwen+3+coder', {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    timeout: 8000,
  });

  const html = res.data;
  const results = [];
  
  // Match: <a rel="nofollow" class="result__a" href="...">TITLE</a>
  const linkRegex = /<a[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  
  while ((match = linkRegex.exec(html)) !== null && results.length < 5) {
    let rawUrl = match[1];
    let title = match[2].replace(/<[^>]+>/g, '').trim();
    
    if (rawUrl.startsWith('//duckduckgo.com/l/?uddg=')) {
      const parts = rawUrl.split('?uddg=');
      if (parts.length > 1) {
        const encoded = parts[1].split('&')[0];
        try {
          rawUrl = decodeURIComponent(encoded);
        } catch(e) {}
      }
    } else if (rawUrl.startsWith('//')) {
      rawUrl = 'https:' + rawUrl;
    }
    
    if (title && rawUrl) {
      results.push({ title, url: rawUrl });
    }
  }

  console.log('Found', results.length, 'results');
  results.forEach((r, i) => console.log(`${i+1}. ${r.title}\n   ${r.url}\n`));
}

testSearch().catch(console.error);
