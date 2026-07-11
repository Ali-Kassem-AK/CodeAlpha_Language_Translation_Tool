import { languages, defaultSource, defaultTarget } from './languages.js';
import { translate } from './api.js';

// Application State
const state = {
  sourceLang: defaultSource,
  targetLang: defaultTarget,
  sourceText: '',
  targetText: '',
  detectedSourceLang: '',
  engine: 'mymemory',
  autoTranslate: true,
  theme: 'light',
  history: [],
  favorites: [],
  sidebarCollapsed: false,
  activeSidebarTab: 'history', // 'history' or 'favorites'
  settings: {
    mymemoryEmail: '',
    libretranslateUrl: 'https://libretranslate.de',
    libretranslateKey: '',
    googleApiKey: '',
    deeplApiKey: '',
    deeplUsePro: false,
    voiceRate: 1.0,
    voicePitch: 1.0,
    ttsVoiceURI: 'default'
  },
  isRecording: false,
  recognition: null
};

// DOM Elements
const body = document.body;

const sourceQuickLangs = document.getElementById('source-quick-langs');
const targetQuickLangs = document.getElementById('target-quick-langs');
const sourceSelectTrigger = document.getElementById('source-select-trigger');
const targetSelectTrigger = document.getElementById('target-select-trigger');
const sourceSelectLabel = document.getElementById('source-select-label');
const targetSelectLabel = document.getElementById('target-select-label');
const sourceDropdown = document.getElementById('source-dropdown');
const targetDropdown = document.getElementById('target-dropdown');
const sourceDropdownOptions = document.getElementById('source-dropdown-options');
const targetDropdownOptions = document.getElementById('target-dropdown-options');
const sourceLangSearch = document.getElementById('source-lang-search');
const targetLangSearch = document.getElementById('target-lang-search');

const sourceTextarea = document.getElementById('source-textarea');
const targetTextarea = document.getElementById('target-textarea');
const targetSkeletonLoader = document.getElementById('target-skeleton-loader');
const sourceVoiceLoader = document.getElementById('source-voice-loader');

const btnPaste = document.getElementById('btn-paste');
const btnSpeakSource = document.getElementById('btn-speak-source');
const btnSpeakTarget = document.getElementById('btn-speak-target');
const btnCopy = document.getElementById('btn-copy');
const btnSwapLanguages = document.getElementById('btn-swap-languages');
const btnTranslateManual = document.getElementById('btn-translate-manual');

const sourceCharCounter = document.getElementById('source-char-counter');
const targetCharCounter = document.getElementById('target-char-counter');





const toastContainer = document.getElementById('toast-container');

// Debounce timer for auto translate
let translationDebounceTimer = null;

// Initialize App
function init() {
  loadLocalStorage();
  setupLanguages();
  setupSpeechSynthesis();
  bindEvents();
  renderHistory();
  updateUIFromState();
  
  // Try to default auto-translate manual button state
  toggleManualTranslateButton();
}

// Load local storage values
function loadLocalStorage() {
  // Set theme to light
  state.theme = 'light';
  body.setAttribute('data-theme', 'light');

  const savedSettings = localStorage.getItem('transflow_settings');
  if (savedSettings) {
    try {
      state.settings = { ...state.settings, ...JSON.parse(savedSettings) };
    } catch (e) {
      console.error('Error loading settings', e);
    }
  }

  // Force MyMemory engine as settings modal is removed
  state.engine = 'mymemory';

  const savedAutoTranslate = localStorage.getItem('transflow_autotranslate');
  if (savedAutoTranslate !== null) {
    state.autoTranslate = savedAutoTranslate === 'true';
  }

  const savedHistory = localStorage.getItem('transflow_history');
  if (savedHistory) {
    try {
      state.history = JSON.parse(savedHistory).map(item => {
        if (item.srcLang === 'auto') item.srcLang = 'en';
        return item;
      });
      localStorage.setItem('transflow_history', JSON.stringify(state.history));
    } catch (e) {}
  }

  const savedFavorites = localStorage.getItem('transflow_favorites');
  if (savedFavorites) {
    try {
      state.favorites = JSON.parse(savedFavorites).map(item => {
        if (item.srcLang === 'auto') item.srcLang = 'en';
        return item;
      });
      localStorage.setItem('transflow_favorites', JSON.stringify(state.favorites));
    } catch (e) {}
  }

  const savedSrcLang = localStorage.getItem('transflow_src_lang');
  if (savedSrcLang) {
    state.sourceLang = savedSrcLang === 'auto' ? 'en' : savedSrcLang;
  }
  const savedTgtLang = localStorage.getItem('transflow_tgt_lang');
  if (savedTgtLang) {
    state.targetLang = savedTgtLang;
  }
}

// Save settings and state
function saveSettingsToLocalStorage() {
  localStorage.setItem('transflow_settings', JSON.stringify(state.settings));
  localStorage.setItem('transflow_engine', state.engine);
  localStorage.setItem('transflow_autotranslate', state.autoTranslate.toString());
}



// Generate Language lists
function setupLanguages() {
  // Quick languages options lists
  const sourceQuick = [
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' }
  ];

  const targetQuick = [
    { code: 'es', name: 'Spanish' },
    { code: 'en', name: 'English' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' }
  ];

  // Render source quick selection
  sourceQuickLangs.innerHTML = '';
  sourceQuick.forEach(lang => {
    const btn = document.createElement('button');
    btn.className = `quick-lang-btn ${state.sourceLang === lang.code ? 'active' : ''}`;
    btn.textContent = lang.name;
    btn.dataset.code = lang.code;
    btn.addEventListener('click', () => setSourceLanguage(lang.code));
    sourceQuickLangs.appendChild(btn);
  });

  // Render target quick selection
  targetQuickLangs.innerHTML = '';
  targetQuick.forEach(lang => {
    const btn = document.createElement('button');
    btn.className = `quick-lang-btn ${state.targetLang === lang.code ? 'active' : ''}`;
    btn.textContent = lang.name;
    btn.dataset.code = lang.code;
    btn.addEventListener('click', () => setTargetLanguage(lang.code));
    targetQuickLangs.appendChild(btn);
  });

  // Populate Custom dropdowns
  renderDropdownOptions(sourceDropdownOptions, true);
  renderDropdownOptions(targetDropdownOptions, false);
}

function renderDropdownOptions(container, isSource, filterText = '') {
  container.innerHTML = '';
  
  const filteredLangs = languages.filter(lang => 
    lang.name.toLowerCase().includes(filterText.toLowerCase()) || 
    lang.native.toLowerCase().includes(filterText.toLowerCase())
  );



  filteredLangs.forEach(lang => {
    const opt = document.createElement('div');
    const isSelected = isSource ? state.sourceLang === lang.code : state.targetLang === lang.code;
    opt.className = `dropdown-option ${isSelected ? 'selected' : ''}`;
    opt.innerHTML = `
      <span><span class="flag">${lang.flag}</span>${lang.name}</span>
      <span style="font-size:11px; opacity:0.6">${lang.native}</span>
    `;
    opt.addEventListener('click', () => {
      if (isSource) {
        setSourceLanguage(lang.code);
      } else {
        setTargetLanguage(lang.code);
      }
      closeAllDropdowns();
    });
    container.appendChild(opt);
  });

  if (filteredLangs.length === 0) {
    const noResults = document.createElement('div');
    noResults.style.padding = '12px';
    noResults.style.color = 'var(--text-muted)';
    noResults.style.fontSize = '13px';
    noResults.textContent = 'No languages found';
    container.appendChild(noResults);
  }
}

// Update Active quick button indicators
function updateQuickLanguageSelectionIndicators() {
  // Source quick buttons
  Array.from(sourceQuickLangs.children).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.code === state.sourceLang);
  });
  // Target quick buttons
  Array.from(targetQuickLangs.children).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.code === state.targetLang);
  });

  // Dropdown trigger labels
  const srcLangObj = languages.find(l => l.code === state.sourceLang);
  sourceSelectLabel.textContent = srcLangObj ? srcLangObj.name : 'English';

  const tgtLangObj = languages.find(l => l.code === state.targetLang);
  targetSelectLabel.textContent = tgtLangObj ? tgtLangObj.name : 'Spanish';

  // Save selected languages in local storage
  localStorage.setItem('transflow_src_lang', state.sourceLang);
  localStorage.setItem('transflow_tgt_lang', state.targetLang);
}

// Modify languages state
function setSourceLanguage(code) {
  if (code === state.targetLang) {
    // If target language is the same as source, swap them
    swapLanguages();
    return;
  }
  state.sourceLang = code;
  updateQuickLanguageSelectionIndicators();
  
  // Highlight selected drop down options
  renderDropdownOptions(sourceDropdownOptions, true);
  
  // Re-translate if input is populated
  if (state.sourceText) {
    triggerTranslation();
  }
}

function setTargetLanguage(code) {
  if (code === 'auto') return; // Target cannot be auto-detect
  if (code === state.sourceLang) {
    swapLanguages();
    return;
  }
  state.targetLang = code;
  updateQuickLanguageSelectionIndicators();
  
  // Highlight selected drop down options
  renderDropdownOptions(targetDropdownOptions, false);
  
  // Re-translate if input is populated
  if (state.sourceText) {
    triggerTranslation();
  }
}

// Close custom dropdowns
function closeAllDropdowns() {
  sourceDropdown.classList.remove('show');
  targetDropdown.classList.remove('show');
}



// Speech Synthesis (Text-to-Speech)
function setupSpeechSynthesis() {
  // Speech synthesis system initialized automatically on use
}

function speakText(text, langCode) {
  if (!window.speechSynthesis || !text) return;

  // Cancel any ongoing speaking
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = state.settings.voiceRate;
  utterance.pitch = state.settings.voicePitch;

  // Find natural speech voice matching language code (e.g. 'es')
  const voices = window.speechSynthesis.getVoices();
  
  if (state.settings.ttsVoiceURI !== 'default') {
    const userVoice = voices.find(v => v.voiceURI === state.settings.ttsVoiceURI);
    if (userVoice) {
      utterance.voice = userVoice;
    }
  } else {
    // Try to auto-match standard voice for language
    const langObj = languages.find(l => l.code === langCode);
    const targetLocale = langObj ? langObj.locale.toLowerCase() : langCode.toLowerCase();
    
    // Find voice matching locale (exact first, e.g. es-es)
    let bestVoice = voices.find(v => v.lang.toLowerCase() === targetLocale);
    if (!bestVoice) {
      // Partial match, e.g. start with 'es'
      bestVoice = voices.find(v => v.lang.toLowerCase().startsWith(targetLocale.split('-')[0]));
    }
    
    if (bestVoice) {
      utterance.voice = bestVoice;
    }
  }

  window.speechSynthesis.speak(utterance);
}

// Swap languages
function swapLanguages() {
  const temp = state.sourceLang;
  state.sourceLang = state.targetLang;
  state.targetLang = temp;

  // Swap text as well
  const tempText = sourceTextarea.value;
  sourceTextarea.value = targetTextarea.value;
  targetTextarea.value = tempText;
  
  state.sourceText = sourceTextarea.value;
  state.targetText = targetTextarea.value;

  updateQuickLanguageSelectionIndicators();
  updateCharCounters();
  
  // Re-run dropdown choices rendering
  renderDropdownOptions(sourceDropdownOptions, true);
  renderDropdownOptions(targetDropdownOptions, false);
  
  if (state.sourceText) {
    triggerTranslation();
  }
}

// Triggers translation with UI states
async function triggerTranslation() {
  if (!state.sourceText || !state.sourceText.trim()) {
    targetTextarea.value = '';
    state.targetText = '';
    updateCharCounters();
    return;
  }

  targetSkeletonLoader.style.display = 'flex';
  targetTextarea.placeholder = '';
  
  try {
    const translationResult = await translate(
      state.sourceText,
      state.sourceLang,
      state.targetLang,
      state.engine,
      state.settings
    );

    targetTextarea.value = translationResult;
    state.targetText = translationResult;
    
    // Check if favorited
    checkIfFavorited();

    // If source language was auto-detect, try to infer the language from API if possible
    // Note: MyMemory returns auto-detection header warning details sometimes,
    // but in general we can just keep state.detectedSourceLang updated.
    
    // Save to translation history
    saveToHistory(state.sourceText, translationResult, state.sourceLang, state.targetLang);

  } catch (error) {
    console.error(error);
    targetTextarea.value = '';
    state.targetText = '';
    showToast(error.message, 'error');
  } finally {
    targetSkeletonLoader.style.display = 'none';
    targetTextarea.placeholder = 'Translation will appear here...';
    updateCharCounters();
  }
}

// Character Counters
function updateCharCounters() {
  const sourceLen = state.sourceText.length;
  const targetLen = state.targetText.length;
  sourceCharCounter.textContent = `${sourceLen} / 5000`;
  targetCharCounter.textContent = `${targetLen} chars`;
}

// Toggle manual button
function toggleManualTranslateButton() {
  if (state.autoTranslate) {
    btnTranslateManual.style.display = 'none';
  } else {
    btnTranslateManual.style.display = 'block';
  }
}

// History & Star Management
function saveToHistory(sourceText, targetText, srcLang, tgtLang) {
  // Sidebar functionality is removed
}

function checkIfFavorited() {
  // Star button is removed from the workbench, favoriting is handled via history/starred sidebar
}

function renderHistory() {
  // Sidebar functionality is removed
}

function toggleStarFromHistory(item) {
  const index = state.favorites.findIndex(
    fav => fav.sourceText === item.sourceText && 
    fav.srcLang === item.srcLang && 
    fav.tgtLang === item.tgtLang
  );

  if (index >= 0) {
    state.favorites.splice(index, 1);
  } else {
    state.favorites.unshift({
      ...item,
      id: Date.now().toString(),
      isStarred: true
    });
  }

  localStorage.setItem('transflow_favorites', JSON.stringify(state.favorites));
  renderHistory();
  checkIfFavorited();
}

function clearAllHistory() {
  if (state.activeSidebarTab === 'history') {
    if (confirm('Are you sure you want to clear your translation history?')) {
      state.history = [];
      localStorage.setItem('transflow_history', JSON.stringify([]));
      renderHistory();
      showToast('History cleared', 'success');
    }
  } else {
    if (confirm('Are you sure you want to clear your starred translations?')) {
      state.favorites = [];
      localStorage.setItem('transflow_favorites', JSON.stringify([]));
      renderHistory();
      checkIfFavorited();
      showToast('Starred translations cleared', 'success');
    }
  }
}



// UI State Bindings
function updateUIFromState() {
  // UI bindings for header elements are removed as they are deleted from markup
}

// Toast notification helper
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${message}</span>
  `;
  toastContainer.appendChild(toast);

  // Auto exit after 3 seconds
  setTimeout(() => {
    toast.classList.add('toast-exit');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 3000);
}

// Setup Event Listeners
function bindEvents() {






  // Select dropdown trigger events
  sourceSelectTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllDropdowns();
    sourceDropdown.classList.toggle('show');
    sourceLangSearch.focus();
  });

  targetSelectTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllDropdowns();
    targetDropdown.classList.toggle('show');
    targetLangSearch.focus();
  });

  // Search input dropdown filtering
  sourceLangSearch.addEventListener('input', (e) => {
    renderDropdownOptions(sourceDropdownOptions, true, e.target.value);
  });

  targetLangSearch.addEventListener('input', (e) => {
    renderDropdownOptions(targetDropdownOptions, false, e.target.value);
  });

  // Close dropdowns when clicking outside
  document.addEventListener('click', closeAllDropdowns);

  // Source text changes
  sourceTextarea.addEventListener('input', () => {
    clearTimeout(translationDebounceTimer);
    state.sourceText = sourceTextarea.value;
    updateCharCounters();
    
    if (state.autoTranslate) {
      translationDebounceTimer = setTimeout(() => {
        triggerTranslation();
      }, 600);
    }
  });



  // Paste text button
  btnPaste.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      sourceTextarea.value = text;
      state.sourceText = text;
      updateCharCounters();
      triggerTranslation();
      showToast('Text pasted from clipboard', 'success');
    } catch (err) {
      showToast('Clipboard access denied. Try Ctrl+V.', 'error');
    }
  });



  // Copy target translation button
  btnCopy.addEventListener('click', () => {
    if (!state.targetText) return;
    navigator.clipboard.writeText(state.targetText)
      .then(() => {
        // Toggle checkmark icon animation
        const copyStandard = document.getElementById('copy-icon-standard');
        const copyCheck = document.getElementById('copy-icon-check');
        
        copyStandard.style.display = 'none';
        copyCheck.style.display = 'block';
        
        showToast('Copied to Clipboard!', 'success');
        
        setTimeout(() => {
          copyStandard.style.display = 'block';
          copyCheck.style.display = 'none';
        }, 2000);
      })
      .catch(() => {
        showToast('Failed to copy text.', 'error');
      });
  });



  // Speak voice buttons
  btnSpeakSource.addEventListener('click', () => speakText(state.sourceText, state.sourceLang));
  btnSpeakTarget.addEventListener('click', () => speakText(state.targetText, state.targetLang));

  // Swap languages button
  btnSwapLanguages.addEventListener('click', swapLanguages);

  // Manual Translate button
  btnTranslateManual.addEventListener('click', triggerTranslation);



}



// Helpers
function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}

function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Fire up
document.addEventListener('DOMContentLoaded', init);
window.addEventListener('load', () => {
  // If fonts don't load immediately or voices aren't ready
  setupSpeechSynthesis();
});
