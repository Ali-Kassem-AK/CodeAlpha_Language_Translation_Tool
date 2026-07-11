/**
 * API Wrapper for various translation engines
 */

/**
 * Main translate router
 * @param {string} text - Text to translate
 * @param {string} source - Source language code (or 'auto')
 * @param {string} target - Target language code
 * @param {string} engine - Engine to use ('mymemory', 'libretranslate', 'google', 'deepl')
 * @param {Object} settings - Settings object containing API keys, email, etc.
 * @returns {Promise<string>} Translated text
 */
export async function translate(text, source, target, engine, settings = {}) {
  if (!text || !text.trim()) return '';

  const cleanText = text.trim();
  const src = source;

  switch (engine) {
    case 'mymemory':
      return await translateMyMemory(cleanText, src, target, settings.mymemoryEmail);
    case 'libretranslate':
      return await translateLibreTranslate(
        cleanText,
        src,
        target,
        settings.libretranslateUrl,
        settings.libretranslateKey
      );
    case 'google':
      return await translateGoogle(cleanText, src, target, settings.googleApiKey);
    case 'deepl':
      return await translateDeepL(cleanText, src, target, settings.deeplApiKey, settings.deeplUsePro);
    default:
      throw new Error(`Unsupported engine: ${engine}`);
  }
}

/**
 * Translate using MyMemory API (Free, keyless)
 */
async function translateMyMemory(text, source, target, email = '') {
  const langpair = `${source}|${target}`;
  let url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(langpair)}`;
  
  if (email && email.trim()) {
    url += `&de=${encodeURIComponent(email.trim())}`;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    
    const data = await response.json();
    if (data.responseStatus !== 200) {
      throw new Error(data.responseDetails || `MyMemory API Error (Code: ${data.responseStatus})`);
    }
    
    return data.responseData.translatedText;
  } catch (error) {
    console.error('MyMemory Translation Error:', error);
    throw new Error(`MyMemory Error: ${error.message}`);
  }
}

/**
 * Translate using LibreTranslate API
 */
async function translateLibreTranslate(text, source, target, baseUrl = '', apiKey = '') {
  const url = (baseUrl || 'https://libretranslate.de').replace(/\/+$/, '') + '/translate';
  
  const payload = {
    q: text,
    source: source,
    target: target,
    format: 'text'
  };

  if (apiKey && apiKey.trim()) {
    payload.api_key = apiKey.trim();
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text();
      let errMsg = `HTTP error! Status: ${response.status}`;
      try {
        const errJson = JSON.parse(errText);
        errMsg = errJson.error || errMsg;
      } catch (e) {}
      throw new Error(errMsg);
    }

    const data = await response.json();
    return data.translatedText;
  } catch (error) {
    console.error('LibreTranslate Translation Error:', error);
    throw new Error(`LibreTranslate Error: ${error.message}`);
  }
}

/**
 * Translate using Google Cloud Translation API
 */
async function translateGoogle(text, source, target, apiKey = '') {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Google Translate API Key is missing. Add it in Settings.');
  }

  const url = `https://translation.googleapis.com/language/translate/v2?key=${apiKey.trim()}`;
  
  const payload = {
    q: [text],
    target: target,
    format: 'text'
  };

  payload.source = source;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errData = await response.json();
      const errMsg = errData.error?.message || `HTTP error! Status: ${response.status}`;
      throw new Error(errMsg);
    }

    const data = await response.json();
    return data.data.translations[0].translatedText;
  } catch (error) {
    console.error('Google Translation Error:', error);
    throw new Error(`Google Translate Error: ${error.message}`);
  }
}

/**
 * Translate using DeepL API
 */
async function translateDeepL(text, source, target, apiKey = '', usePro = false) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('DeepL API Key is missing. Add it in Settings.');
  }

  const baseUrl = usePro ? 'https://api.deepl.com' : 'https://api-free.deepl.com';
  const url = `${baseUrl}/v2/translate`;

  // DeepL target language codes are strict about sub-types (e.g. EN-US or EN-GB, PT-PT or PT-BR)
  // We'll normalize target to upper case. If target is 'en', we'll map to 'EN-US' to be safe.
  // If target is 'pt', we'll map to 'PT-PT'.
  let normalizedTarget = target.toUpperCase();
  if (normalizedTarget === 'EN') normalizedTarget = 'EN-US';
  if (normalizedTarget === 'PT') normalizedTarget = 'PT-PT';

  const payload = {
    text: [text],
    target_lang: normalizedTarget
  };

  payload.source_lang = source.toUpperCase();

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `DeepL-Auth-Key ${apiKey.trim()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text();
      let errMsg = `HTTP error! Status: ${response.status}`;
      try {
        const errJson = JSON.parse(errText);
        errMsg = errJson.message || errMsg;
      } catch (e) {}
      throw new Error(errMsg);
    }

    const data = await response.json();
    return data.translations[0].text;
  } catch (error) {
    console.error('DeepL Translation Error:', error);
    throw new Error(`DeepL Error: ${error.message}`);
  }
}
