import datetime
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

# Simple in-memory cache
cache = {
    "data": None,
    "last_fetched": None
}
CACHE_DURATION = datetime.timedelta(minutes=15)

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    req = urllib.request.Request(
        url,
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BigQueryReleasePulse/1.0'}
    )
    with urllib.request.urlopen(req, timeout=10) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns)
        title_text = title.text if title is not None else ""
        
        updated = entry.find('atom:updated', ns)
        updated_text = updated.text if updated is not None else ""
        
        content = entry.find('atom:content', ns)
        content_text = content.text if content is not None else ""
        
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        link = link_elem.get('href') if link_elem is not None else ""
        
        # Fallback if alternate link is not found
        if not link:
            link_elem = entry.find("atom:link", ns)
            if link_elem is not None:
                link = link_elem.get('href')
                
        entries.append({
            'title': title_text,
            'updated': updated_text,
            'content': content_text,
            'link': link
        })
        
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = datetime.datetime.now()
    
    if (not force_refresh and 
        cache["data"] is not None and 
        cache["last_fetched"] is not None and 
        (now - cache["last_fetched"]) < CACHE_DURATION):
        return jsonify({
            "status": "success",
            "source": "cache",
            "last_fetched": cache["last_fetched"].isoformat(),
            "notes": cache["data"]
        })
        
    try:
        data = fetch_and_parse_feed()
        cache["data"] = data
        cache["last_fetched"] = now
        return jsonify({
            "status": "success",
            "source": "network",
            "last_fetched": now.isoformat(),
            "notes": data
        })
    except Exception as e:
        # If fetch fails but we have cached data, fall back to cache
        if cache["data"] is not None:
            return jsonify({
                "status": "success",
                "source": "cache_fallback",
                "last_fetched": cache["last_fetched"].isoformat(),
                "notes": cache["data"],
                "warning": f"Failed to fetch fresh data: {str(e)}"
            })
        return jsonify({
            "status": "error",
            "message": f"Failed to fetch release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
