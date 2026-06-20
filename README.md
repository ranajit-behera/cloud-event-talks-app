# BigQuery Release Pulse

**BigQuery Release Pulse** is a modern, responsive single-page web dashboard that aggregates, parses, and shares the latest release notes for Google Cloud BigQuery. Built using a Python Flask backend and a clean vanilla HTML/CSS/JavaScript frontend, the application simplifies keeping teams and social channels informed about BigQuery features, deprecations, announcements, and issues.

---

## ✨ Features

* **Real-Time Atom Feed Aggregation**: Automatically requests and parses Google's official BigQuery release notes XML feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`).
* **15-Minute Cache Layer**: Caches feed contents in-memory for 15 minutes to improve latency and prevent rate-limiting. Falls back to the stale cache if a network error occurs.
* **Granular Client-Side Parsing**: Uses browser-native HTML parsing to divide complex daily entries into individual, categorized sub-update cards.
* **Instant Filter & Search**: Offers real-time filtering of release types (Features, Announcements, Issues, Deprecations) and fast text-matching search functionality.
* **Mock Tweet Composer**: Select any update to generate a formatted draft. Includes a character counter (up to the 280-character limit), an overflow progress indicator, copy-to-clipboard, and native X sharing via Web Intents.
* **Responsive Dark-Mode Aesthetic**: Styled with a deep charcoal theme, gradient accents, glassmorphic headers, and timeline connectors.

---

## 🛠️ Technology Stack

* **Backend**: Python 3.11+ / Flask
* **Frontend**: Vanilla HTML5, Vanilla Javascript (ES6+), Vanilla CSS3 (no external libraries/Tailwind)
* **API Feeds**: Google Cloud Atom Feed XML Parser (`xml.etree.ElementTree`)

---

## 📁 Directory Structure

```
agy-cli-project/
├── app.py                  # Core Flask server (Routes, Fetching, In-memory Caching)
├── requirements.txt        # Backend dependencies
├── .gitignore              # Configured paths excluded from git
├── README.md               # Project documentation
├── templates/
│   └── index.html          # Dashboard semantic HTML structure
└── static/
    ├── css/
    │   └── style.css       # Custom dark-theme stylesheet
    └── js/
        └── app.js          # Timeline parsing, UI event listeners, X Composer controls
```

---

## 🚀 Setup and Installation

### 1. Prerequisites
Ensure you have **Python 3.11** (or higher) and **Git** installed on your system.

### 2. Clone the Repository
```bash
git clone https://github.com/ranajit-behera/cloud-event-talks-app.git
cd cloud-event-talks-app
```

### 3. Create and Activate a Virtual Environment
**Windows (PowerShell)**:
```powershell
python -m venv .venv
.venv\Scripts\activate
```

**macOS/Linux**:
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 4. Install Dependencies
```bash
pip install -r requirements.txt
```

### 5. Run the Server
```bash
python app.py
```

Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🧪 Testing the Dashboard

1. **Verify Live Sync**: Note the green pulsing **Connected** dot in the sidebar, which confirms that the feed successfully loaded from Google Cloud.
2. **Select & Share**: Click on any card in the timeline. The card will highlight, and the **Tweet Composer** on the right will auto-populate with formatted text and an attachment.
3. **Verify Constraints**: Try typing in the Composer textarea. Notice the character counter change. Write over 280 characters to verify that the bar turns red and the "Tweet on X" button gets disabled.
4. **Try Searching**: Enter a keyword such as `Gemini` or `AlloyDB` into the search bar at the top to filter the updates dynamically.
