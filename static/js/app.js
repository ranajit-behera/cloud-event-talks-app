/**
 * BigQuery Release Pulse - Frontend Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- Application State ---
    let rawEntries = [];
    let parsedUpdates = [];
    let selectedUpdate = null;
    let categoryFilter = 'all';
    let searchQuery = '';

    // --- DOM Elements ---
    const btnRefresh = document.getElementById('btn-refresh');
    const spinnerIcon = document.getElementById('spinner-icon');
    const statusDot = document.getElementById('status-dot');
    const statusText = document.getElementById('status-text');
    const syncSource = document.getElementById('sync-source');
    const syncTime = document.getElementById('sync-time');
    
    // Filters
    const filterBtns = document.querySelectorAll('.filter-btn');
    const countAll = document.getElementById('count-all');
    const countFeature = document.getElementById('count-feature');
    const countAnnouncement = document.getElementById('count-announcement');
    const countIssue = document.getElementById('count-issue');
    const countDeprecation = document.getElementById('count-deprecation');

    // Feed area
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    const resultsCount = document.getElementById('results-count');
    const feedLoader = document.getElementById('feed-loader');
    const feedError = document.getElementById('feed-error');
    const feedErrorMessage = document.getElementById('error-message');
    const btnRetry = document.getElementById('btn-retry');
    const timelineContainer = document.getElementById('timeline-container');
    const noResults = document.getElementById('no-results');

    // Composer
    const composerEmpty = document.getElementById('composer-empty');
    const composerActive = document.getElementById('composer-active');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCountEl = document.getElementById('char-count');
    const progressBar = document.getElementById('tweet-progress-bar');
    const btnCopyTweet = document.getElementById('btn-copy-tweet');
    const btnTweet = document.getElementById('btn-tweet');
    
    const attachmentBadgeType = document.getElementById('attachment-badge-type');
    const attachmentDate = document.getElementById('attachment-date');
    const attachmentExcerptText = document.getElementById('attachment-excerpt-text');

    // --- API Interactions ---
    /**
     * Fetch Release Notes from Flask API
     * @param {boolean} forceRefresh - Bypasses Flask server cache if true
     */
    async function fetchReleaseNotes(forceRefresh = false) {
        showLoader();
        
        try {
            const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.status === 'success') {
                rawEntries = data.notes;
                
                // Update header metrics
                updateSyncStatus(data.source, data.last_fetched);
                
                // Parse HTML release notes into structured sub-updates
                processRawEntries();
                
                // Display statistics & render updates
                updateCategoryCounts();
                filterAndRenderTimeline();
            } else {
                throw new Error(data.message || 'Unknown server error');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showError(error.message);
        }
    }

    // --- Data Processing & Parsing ---
    /**
     * Loops through XML Atom entries and parses HTML contents
     */
    function processRawEntries() {
        parsedUpdates = [];
        let idCounter = 0;
        
        rawEntries.forEach(entry => {
            const updatesFromEntry = parseEntryContent(entry);
            updatesFromEntry.forEach(upd => {
                upd.id = `upd-${idCounter++}`;
                parsedUpdates.push(upd);
            });
        });
    }

    /**
     * Parses HTML release notes entry content and groups updates by h3 tag
     * @param {object} entry - Raw entry containing title, link, content
     */
    function parseEntryContent(entry) {
        if (!entry.content) return [];
        
        const parser = new DOMParser();
        const doc = parser.parseFromString(entry.content, 'text/html');
        const children = Array.from(doc.body.children);
        
        const updates = [];
        let currentUpdate = null;
        
        children.forEach(child => {
            if (child.tagName === 'H3') {
                if (currentUpdate) {
                    updates.push(currentUpdate);
                }
                currentUpdate = {
                    date: entry.title,
                    dateIso: entry.updated,
                    link: entry.link,
                    type: child.textContent.trim(),
                    htmlContent: '',
                    textContent: ''
                };
            } else {
                if (!currentUpdate) {
                    // Create default grouping if content appears before any H3
                    currentUpdate = {
                        date: entry.title,
                        dateIso: entry.updated,
                        link: entry.link,
                        type: 'Feature', // Default type
                        htmlContent: '',
                        textContent: ''
                    };
                }
                currentUpdate.htmlContent += child.outerHTML;
                currentUpdate.textContent += child.textContent + ' ';
            }
        });
        
        if (currentUpdate) {
            updates.push(currentUpdate);
        }
        
        // Post-processing to clean up text content white spaces
        updates.forEach(upd => {
            upd.textContent = upd.textContent.replace(/\s+/g, ' ').trim();
        });
        
        return updates;
    }

    // --- UI State Toggles ---
    function showLoader() {
        feedLoader.style.display = 'flex';
        feedError.style.display = 'none';
        timelineContainer.style.display = 'none';
        noResults.style.display = 'none';
        btnRefresh.classList.add('loading');
    }

    function showError(message) {
        feedLoader.style.display = 'none';
        feedError.style.display = 'flex';
        feedErrorMessage.textContent = message;
        timelineContainer.style.display = 'none';
        noResults.style.display = 'none';
        btnRefresh.classList.remove('loading');
        
        // Status dot changes color on error
        statusDot.className = 'status-dot';
        statusDot.style.backgroundColor = '#ff1744';
        statusText.textContent = 'Sync Error';
    }

    function showContent() {
        feedLoader.style.display = 'none';
        feedError.style.display = 'none';
        timelineContainer.style.display = 'block';
        btnRefresh.classList.remove('loading');
    }

    /**
     * Updates branding panel with sync status (network vs cache)
     */
    function updateSyncStatus(source, isoTimestamp) {
        statusDot.className = 'status-dot green';
        statusDot.style.backgroundColor = '';
        statusText.textContent = 'Connected';
        
        const sourceLabel = source === 'cache' ? 'Cache (Local)' : 'Feed (Live)';
        syncSource.textContent = sourceLabel;
        
        const dateObj = new Date(isoTimestamp);
        syncTime.textContent = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    /**
     * Calculates count numbers next to filter labels
     */
    function updateCategoryCounts() {
        const counts = {
            all: parsedUpdates.length,
            Feature: 0,
            Announcement: 0,
            Issue: 0,
            Deprecation: 0
        };
        
        parsedUpdates.forEach(upd => {
            const key = upd.type;
            if (counts.hasOwnProperty(key)) {
                counts[key]++;
            }
        });
        
        countAll.textContent = counts.all;
        countFeature.textContent = counts.Feature;
        countAnnouncement.textContent = counts.Announcement;
        countIssue.textContent = counts.Issue;
        countDeprecation.textContent = counts.Deprecation;
    }

    // --- Timeline Rendering ---
    /**
     * Filters, searches, and renders updates based on current filters and search values
     */
    function filterAndRenderTimeline() {
        let filtered = parsedUpdates.filter(upd => {
            // Apply category filter
            if (categoryFilter !== 'all' && upd.type !== categoryFilter) {
                return false;
            }
            
            // Apply keyword search
            if (searchQuery) {
                const query = searchQuery.toLowerCase();
                const inText = upd.textContent.toLowerCase().includes(query);
                const inType = upd.type.toLowerCase().includes(query);
                const inDate = upd.date.toLowerCase().includes(query);
                return inText || inType || inDate;
            }
            
            return true;
        });

        // Update results counter text
        if (searchQuery) {
            resultsCount.textContent = `Found ${filtered.length} updates matching "${searchQuery}"`;
        } else {
            resultsCount.textContent = categoryFilter === 'all' 
                ? `Showing all ${filtered.length} updates` 
                : `Showing ${filtered.length} ${categoryFilter}s`;
        }

        if (filtered.length === 0) {
            timelineContainer.innerHTML = '';
            timelineContainer.style.display = 'none';
            noResults.style.display = 'flex';
            showContent();
            return;
        }

        noResults.style.display = 'none';
        
        // Group filtered updates by Date
        const grouped = {};
        filtered.forEach(upd => {
            if (!grouped[upd.date]) {
                grouped[upd.date] = [];
            }
            grouped[upd.date].push(upd);
        });

        // Render HTML Timeline
        let html = '';
        Object.keys(grouped).forEach(date => {
            const dateAnchor = date.replace(/\s+/g, '_');
            const detailUrl = `https://docs.cloud.google.com/bigquery/docs/release-notes#${dateAnchor}`;
            
            html += `
                <div class="timeline-day">
                    <div class="timeline-node"></div>
                    <div class="timeline-date">
                        <span>${date}</span>
                        <a href="${detailUrl}" target="_blank" title="View official release page" aria-label="View official release notes page for ${date}">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                <polyline points="15 3 21 3 21 9"></polyline>
                                <line x1="10" y1="14" x2="21" y2="3"></line>
                            </svg>
                        </a>
                    </div>
                    <div class="timeline-cards-group">
            `;
            
            grouped[date].forEach(upd => {
                const typeClass = upd.type.toLowerCase();
                const isSelected = selectedUpdate && selectedUpdate.id === upd.id;
                
                html += `
                    <div class="update-card ${isSelected ? 'selected' : ''}" data-id="${upd.id}">
                        <div class="card-header">
                            <span class="type-pill ${typeClass}">${escapeHtml(upd.type)}</span>
                            <div class="card-actions">
                                <button class="btn-card-action btn-tweet-now" data-action="tweet" title="Direct Tweet" aria-label="Compose tweet for this update">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                    </svg>
                                </button>
                            </div>
                        </div>
                        <div class="card-body">
                            ${upd.htmlContent}
                        </div>
                        <div class="card-selector" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                        </div>
                    </div>
                `;
            });
            
            html += `
                    </div>
                </div>
            `;
        });

        timelineContainer.innerHTML = html;
        showContent();
        attachCardListeners();
    }

    /**
     * Attaches click handlers to dynamically rendered cards
     */
    function attachCardListeners() {
        const cards = timelineContainer.querySelectorAll('.update-card');
        cards.forEach(card => {
            card.addEventListener('click', (e) => {
                const id = card.getAttribute('data-id');
                const updateObj = parsedUpdates.find(u => u.id === id);
                
                // If user clicks the quick tweet icon inside the card, select & compose immediately
                const isTweetAction = e.target.closest('[data-action="tweet"]');
                
                selectUpdate(updateObj);
                
                if (isTweetAction) {
                    e.stopPropagation(); // Stop general card selection click from firing again
                    // Scroll to the composer on small viewports
                    document.getElementById('composer-aside').scrollIntoView({ behavior: 'smooth' });
                }
            });
        });
    }

    /**
     * Sets selection state and updates composer
     * @param {object} updateObj - Selected update details
     */
    function selectUpdate(updateObj) {
        // Toggle selection
        if (selectedUpdate && selectedUpdate.id === updateObj.id) {
            // Already selected, let's keep it selected or toggle off? Let's keep it active.
            // But let's trigger highlights.
        }
        
        selectedUpdate = updateObj;
        
        // Remove class from all cards and add to the selected card
        const cards = timelineContainer.querySelectorAll('.update-card');
        cards.forEach(c => {
            if (c.getAttribute('data-id') === updateObj.id) {
                c.classList.add('selected');
            } else {
                c.classList.remove('selected');
            }
        });

        populateComposer(updateObj);
    }

    // --- Tweet Composer ---
    /**
     * Sets the composer view active and generates draft text based on the selected update
     */
    function populateComposer(update) {
        composerEmpty.style.display = 'none';
        composerActive.style.display = 'flex';

        // Set composer mock link card details
        attachmentBadgeType.className = `badge ${update.type.toLowerCase()}-badge`;
        attachmentBadgeType.textContent = update.type.toUpperCase();
        attachmentDate.textContent = update.date;
        
        // Set short snippet for card graphic
        let snippet = update.textContent;
        if (snippet.length > 80) {
            snippet = snippet.substring(0, 80) + '...';
        }
        attachmentExcerptText.textContent = snippet;

        // Generate draft text
        const draftText = generateDefaultTweetText(update);
        tweetTextarea.value = draftText;
        
        updateCharCount();
    }

    /**
     * Formats update text into a polished social media message under 280 chars
     */
    function generateDefaultTweetText(update) {
        const dateStr = update.date;
        const typeStr = update.type.toUpperCase();
        const dateAnchor = dateStr.replace(/\s+/g, '_');
        const link = update.link ? `${update.link}` : 'https://docs.cloud.google.com/bigquery/docs/release-notes';

        // Standard Twitter length formula
        // Prefix: "BigQuery Update [June 17] - FEATURE: "
        // Suffix: "\n\n#BigQuery #GoogleCloud\nhttps://..."
        const prefix = `BigQuery Update (${dateStr}) | ${typeStr}: `;
        const suffix = `\n\n#BigQuery #GoogleCloud\n${link}`;
        
        const maxExcerptLen = 280 - prefix.length - suffix.length - 6;
        let excerpt = update.textContent;
        
        // Strip out brackets code blocks might introduce
        excerpt = excerpt.replace(/`([^`]+)`/g, '$1');
        
        if (excerpt.length > maxExcerptLen) {
            excerpt = excerpt.substring(0, maxExcerptLen);
            const lastSpace = excerpt.lastIndexOf(' ');
            if (lastSpace > 0) {
                excerpt = excerpt.substring(0, lastSpace);
            }
            excerpt += '...';
        }
        
        return `${prefix}${excerpt}${suffix}`;
    }

    /**
     * Recalculates remaining characters and controls limits/progress bar colors
     */
    function updateCharCount() {
        const text = tweetTextarea.value;
        const charCount = text.length;
        charCountEl.textContent = charCount;
        
        // Progress bar width (max 280)
        const pct = Math.min((charCount / 280) * 100, 100);
        progressBar.style.width = `${pct}%`;
        
        // Change color based on limit proximity
        if (charCount > 280) {
            progressBar.className = 'tweet-progress-bar danger';
            btnTweet.disabled = true;
            charCountEl.style.color = '#ff1744';
        } else if (charCount > 240) {
            progressBar.className = 'tweet-progress-bar warning';
            btnTweet.disabled = false;
            charCountEl.style.color = '#ffa726';
        } else {
            progressBar.className = 'tweet-progress-bar';
            btnTweet.disabled = false;
            charCountEl.style.color = '';
        }
    }

    // --- Helper Functions ---
    function escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, function(m) { return map[m]; });
    }

    // --- Event Listeners ---
    // Refresh Button Click
    btnRefresh.addEventListener('click', () => {
        if (!btnRefresh.classList.contains('loading')) {
            fetchReleaseNotes(true);
        }
    });

    // Retry Button Click
    btnRetry.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    // Filters Category Buttons
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            categoryFilter = btn.getAttribute('data-type');
            filterAndRenderTimeline();
        });
    });

    // Search input keyword search
    let searchDebounce;
    searchInput.addEventListener('input', () => {
        if (searchInput.value) {
            searchClear.style.display = 'block';
        } else {
            searchClear.style.display = 'none';
        }
        
        // Simple debounce
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(() => {
            searchQuery = searchInput.value.trim();
            filterAndRenderTimeline();
        }, 200);
    });

    // Clear search keyword button
    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        searchClear.style.display = 'none';
        filterAndRenderTimeline();
        searchInput.focus();
    });

    // Tweet text area updates character limit
    tweetTextarea.addEventListener('input', updateCharCount);

    // Copy Tweet Draft to Clipboard
    btnCopyTweet.addEventListener('click', () => {
        navigator.clipboard.writeText(tweetTextarea.value)
            .then(() => {
                const originalText = btnCopyTweet.innerHTML;
                btnCopyTweet.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00e676" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    <span style="color: #00e676;">Copied!</span>
                `;
                
                setTimeout(() => {
                    btnCopyTweet.innerHTML = originalText;
                }, 2000);
            })
            .catch(err => {
                console.error('Could not copy text: ', err);
            });
    });

    // Share Tweet Link (Twitter Web Intent)
    btnTweet.addEventListener('click', () => {
        const text = tweetTextarea.value;
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer,width=550,height=420');
    });

    // --- Init App ---
    fetchReleaseNotes(false);
});
