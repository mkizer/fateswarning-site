#!/usr/bin/env python3
"""
videos_wp_to_astro.py
Parse a WordPress WXR export XML containing video posts (e.g., scripts/videos_export.xml)
and populate the `const videos = [...]` array in src/pages/videos.astro.

Features:
- Extracts published WordPress posts with YouTube embeds (iframes, links, or bare URLs).
- Deduplicates entries sharing the same YouTube video ID (preferring non-playlist embeds
  and entries with richer descriptive text).
- Derives each video's `title` directly from YouTube's public oEmbed endpoint (with graceful
  fallback to the WordPress post title when offline or unavailable).
- Resolves `album` ("Album Title (YYYY)") from Fates Warning's discography / song mapping
  and post text.
- Preserves all descriptive text from the post as clean HTML paragraphs in `notes`,
  maintaining stanza line breaks for lyrics and adding target="_blank" rel="noopener noreferrer"
  on links.
- Sorts videos in descending sequence by release date.
"""

import argparse
import html
import json
import re
import sys
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path
from urllib.parse import quote

import requests
from bs4 import BeautifulSoup, Comment


XML_NAMESPACES = {
    'wp': 'http://wordpress.org/export/1.2/',
    'content': 'http://purl.org/rss/1.0/modules/content/',
    'dc': 'http://purl.org/dc/elements/1.1/',
}

REQUEST_HEADERS = {
    'User-Agent': 'fateswarning-site-wp-migrator/1.0 (+https://fateswarning.com)',
}

# Ordered rules: more specific live/reissue/era matches appear before studio album fallbacks.
ALBUM_RULES: list[tuple[str, list[str]]] = [
    (
        'Live Over Europe (2018)',
        [
            'live over europe',
            'live 2018',
        ],
    ),
    (
        'Long Day Good Night (2020)',
        [
            'long day good night',
            'scars',
            'now comes the rain',
            'begin again',
            'shuttered world',
            'under the sun',
            'the destination onward',
            'alone we walk',
            'the way home',
            'when snow falls',
            'glass houses',
            'the longest shadow of the day',
            'the last song',
        ],
    ),
    (
        'Theories of Flight (2016)',
        [
            'theories of flight',
            'from the rooftops',
            'white flag',
            'seven stars',
            'sos',
            'the light and shade of things',
            '2017 tour',
            '2018 tour',
        ],
    ),
    (
        'Darkness in a Different Light (2013)',
        [
            'darkness in a different light',
            'firefly',
            'i am',
            'one thousand fires',
            'o chloroform',
            'kneel and obey',
            'and yet it moves',
        ],
    ),
    (
        'FWX (2004)',
        [
            'fwx',
            'another perfect day',
            'left here',
            'simple human',
            'river wide ocean deep',
            'heal me',
            'a handful of doubt',
        ],
    ),
    (
        'Disconnected (2000)',
        [
            'disconnected',
            'still remains',
            'pieces of me',
        ],
    ),
    (
        'A Pleasant Shade of Gray (1997)',
        [
            'a pleasant shade of gray',
            'pleasant shade of gray',
        ],
    ),
    (
        'Inside Out (1994)',
        [
            'inside out',
            'monument',
            'pale fire',
        ],
    ),
    (
        'Parallels (1991)',
        [
            'parallels',
            'point of view',
            'eye to eye',
            'eleventh hour',
            'we only say goodbye',
        ],
    ),
    (
        'Perfect Symmetry (1989)',
        [
            'perfect symmetry',
            'through different eyes',
            'part of the machine',
            'nothing left to say',
        ],
    ),
    (
        'No Exit (1988)',
        [
            'no exit',
            'anarchy divine',
            'silent cries',
            'the ivory gate of dreams',
        ],
    ),
    (
        'Awaken the Guardian (1986)',
        [
            'awaken the guardian',
            'fata morgana',
            'guardian',
            'prelude to ruin',
        ],
    ),
    (
        'The Spectre Within (1985)',
        [
            'the spectre within',
            'spectre within',
            'victor arduini',
            'march of 85',
            'from 1985',
        ],
    ),
    (
        'Night on Bröcken (1984)',
        [
            'night on bröcken',
            'night on brocken',
            'night on broken',
        ],
    ),
]


def clean_text(text: str) -> str:
    """Unescape HTML entities and strip whitespace."""
    if not text:
        return ''
    return html.unescape(text.strip())


def extract_youtube_info(html_content: str) -> tuple[str | None, bool]:
    """
    Extract the first YouTube video ID from HTML content and indicate whether
    it came from a playlist embed (?list=...).
    """
    if not html_content:
        return None, False

    patterns = [
        r'(?:https?:)?//(?:www\.)?(?:youtu\.be/|youtube\.com/(?:embed/|v/|shorts/|watch\?v=|watch\?[^"\'\s<>]+&v=))([\w-]{11})([^"\'\s<>]*)',
    ]
    for pattern in patterns:
        match = re.search(pattern, html_content, flags=re.IGNORECASE)
        if match:
            yt_id = match.group(1)
            trailing = match.group(2) or ''
            is_playlist = 'list=' in trailing.lower()
            return yt_id, is_playlist
    return None, False


def fetch_youtube_title(video_id: str, strip_band_prefix: bool = True) -> str | None:
    """Fetch the video's title from YouTube's public oEmbed endpoint."""
    watch_url = f'https://www.youtube.com/watch?v={video_id}'
    oembed_url = f'https://www.youtube.com/oembed?url={quote(watch_url, safe="")}&format=json'
    try:
        resp = requests.get(oembed_url, headers=REQUEST_HEADERS, timeout=10)
        if resp.status_code == 200:
            data = resp.json()
            title = clean_text(data.get('title', ''))
            if title and strip_band_prefix:
                cleaned = re.sub(r'^\s*fates\s+warning\s*[-–—:|]\s*', '', title, flags=re.IGNORECASE).strip()
                if cleaned:
                    title = cleaned
            return title or None
        print(f'  Warning: YouTube oEmbed HTTP {resp.status_code} for {video_id}')
    except Exception as exc:
        print(f'  Warning: Could not fetch YouTube title for {video_id}: {exc}')
    return None


def resolve_album(video_title: str, wp_title: str, notes_text: str, release_year: str) -> str:
    """
    Resolve "Album Title (YYYY)" for a video based on Fates Warning's discography,
    video title, WordPress post title, and descriptive text.
    """
    combined = f'{video_title}\n{wp_title}\n{notes_text}'.lower()

    # Exact song match check for short titles like "One" (avoid false matches on the word "one")
    title_only = f'{video_title}\n{wp_title}'.lower()
    if re.search(r'(?:^|["“\'\s-])one(?:\s*\(|["”\'\s-]|$)', title_only) and 'disconnected' in combined:
        return 'Disconnected (2000)'

    for album_label, keywords in ALBUM_RULES:
        for kw in keywords:
            if len(kw) <= 3:
                if re.search(rf'\b{re.escape(kw)}\b', combined):
                    return album_label
            elif kw in combined:
                return album_label

    # Fallback: try to extract an explicit 'album "Title"' mention + year
    album_match = re.search(r'album\s+["“]([^"”]+)["”]', notes_text, flags=re.IGNORECASE)
    if album_match:
        found_album = album_match.group(1).strip()
        year_match = re.search(r'\b(19\d{2}|20\d{2})\b', notes_text)
        year = year_match.group(1) if year_match else release_year
        return f'{found_album} ({year})' if year else found_album

    return f'Fates Warning ({release_year})' if release_year else 'Fates Warning'


def extract_notes_paragraphs(html_content: str) -> list[str]:
    """
    Extract all descriptive text from a WordPress video post as clean HTML paragraph strings,
    removing the embedded iframe/video shortcode while preserving links, emphasis, and
    lyric stanza line breaks.
    """
    if not html_content or not html_content.strip():
        return []

    # Normalize line endings and non-breaking spaces
    cleaned = html_content.replace('\r\n', '\n').replace('\r', '\n')
    cleaned = cleaned.replace('\xa0', ' ').replace('&nbsp;', ' ')
    # Remove WordPress <!--more--> tags and caption/video shortcodes
    cleaned = re.sub(r'<!--\s*more\s*-->', '\n\n', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'\[video[^\]]*\].*?\[/video\]', '', cleaned, flags=re.DOTALL | re.IGNORECASE)

    soup = BeautifulSoup(cleaned, 'html.parser')

    # Strip HTML comments, iframes, scripts, styles, and TinyMCE bookmarks
    for comment in soup.find_all(string=lambda s: isinstance(s, Comment)):
        comment.extract()
    for tag in soup.find_all(['iframe', 'script', 'style']):
        tag.decompose()
    for span in soup.find_all('span'):
        if span.get('data-mce-type') == 'bookmark' or 'mce_SELRES_start' in (span.get('class') or []):
            span.decompose()
        else:
            span.unwrap()

    # Clean attributes on allowed inline tags
    for a in soup.find_all('a'):
        href = (a.get('href') or '').strip()
        if not href:
            a.unwrap()
            continue
        a.attrs = {
            'href': href,
            'target': '_blank',
            'rel': 'noopener noreferrer',
        }

    for tag in soup.find_all(['em', 'i', 'strong', 'b', 'p', 'blockquote', 'div']):
        tag.attrs = {}

    # Unwrap block containers into double-newline-separated HTML chunks
    for block in soup.find_all(['p', 'blockquote', 'div']):
        block.insert_before('\n\n')
        block.insert_after('\n\n')
        block.unwrap()

    raw_html = str(soup).strip()
    if not raw_html:
        return []

    # Split into paragraphs on blank lines
    chunks = re.split(r'\n\s*\n', raw_html)
    paragraphs: list[str] = []

    for chunk in chunks:
        chunk = chunk.strip()
        if not chunk:
            continue

        # Convert single line breaks inside a chunk (e.g. lyric verses) into <br />
        lines = [line.strip() for line in chunk.split('\n') if line.strip()]
        if not lines:
            continue
        paragraph_html = '<br />'.join(lines)
        # Collapse duplicate <br /> sequences
        paragraph_html = re.sub(r'(?:<br\s*/?>\s*){2,}', '<br />', paragraph_html, flags=re.IGNORECASE)
        paragraph_html = re.sub(r'^(?:<br\s*/?>)+|(?:<br\s*/?>)+$', '', paragraph_html, flags=re.IGNORECASE).strip()

        # Skip chunks that have no visible text
        plain = BeautifulSoup(paragraph_html, 'html.parser').get_text(strip=True)
        if not plain:
            continue
        paragraphs.append(paragraph_html)

    return paragraphs


def parse_release_datetime(date_str: str) -> datetime:
    """Parse WordPress datetime string into a datetime object for reliable sorting."""
    for fmt in ('%Y-%m-%d %H:%M:%S', '%Y-%m-%d'):
        try:
            return datetime.strptime(date_str.strip(), fmt)
        except Exception:
            continue
    return datetime.min


def parse_videos_xml(xml_path: Path) -> list[dict]:
    """Parse WXR XML and return published video posts."""
    tree = ET.parse(xml_path)
    root = tree.getroot()
    channel = root.find('channel')
    if channel is None:
        raise ValueError(f'Invalid WordPress XML file: no <channel> found in {xml_path}')

    posts = []
    for item in channel.findall('item'):
        post_type = item.findtext('wp:post_type', '', XML_NAMESPACES)
        status = item.findtext('wp:status', '', XML_NAMESPACES)
        if post_type != 'post' or status != 'publish':
            continue

        post_id = item.findtext('wp:post_id', '', XML_NAMESPACES)
        wp_title = clean_text(item.findtext('title', '') or '')
        date_gmt = item.findtext('wp:post_date_gmt', '', XML_NAMESPACES)
        date_local = item.findtext('wp:post_date', '', XML_NAMESPACES)
        raw_date = date_gmt if date_gmt and date_gmt != '0000-00-00 00:00:00' else date_local
        body = item.findtext('content:encoded', '', XML_NAMESPACES) or ''

        yt_id, is_playlist = extract_youtube_info(body)
        if not yt_id:
            print(f'Skipping non-YouTube post: [{post_id}] {wp_title}')
            continue

        notes = extract_notes_paragraphs(body)
        posts.append({
            'id': post_id,
            'wp_title': wp_title,
            'date_str': raw_date,
            'dt': parse_release_datetime(raw_date),
            'videoId': yt_id,
            'is_playlist': is_playlist,
            'notes': notes,
        })

    return posts


def deduplicate_videos(raw_posts: list[dict]) -> list[dict]:
    """
    Deduplicate posts sharing the same videoId.
    Prefers non-playlist embeds over playlist embeds, then richer notes, then newer post date.
    """
    by_id: dict[str, dict] = {}
    for post in raw_posts:
        vid = post['videoId']
        if vid not in by_id:
            by_id[vid] = post
            continue

        existing = by_id[vid]
        existing_score = (0 if existing['is_playlist'] else 1, len(''.join(existing['notes'])), existing['dt'])
        candidate_score = (0 if post['is_playlist'] else 1, len(''.join(post['notes'])), post['dt'])
        if candidate_score > existing_score:
            print(f"  Deduplicating {vid}: preferring '{post['wp_title']}' over '{existing['wp_title']}'")
            by_id[vid] = post
        else:
            print(f"  Deduplicating {vid}: keeping '{existing['wp_title']}', skipping '{post['wp_title']}'")

    return list(by_id.values())


def format_videos_ts_array(videos: list[dict]) -> str:
    """Format the videos list as a clean TypeScript `const videos = [...]` declaration."""
    lines = ['const videos = [']
    for v in videos:
        lines.append('  {')
        lines.append(f"    title: {json.dumps(v['title'], ensure_ascii=False)},")
        lines.append(f"    album: {json.dumps(v['album'], ensure_ascii=False)},")
        lines.append(f"    videoId: {json.dumps(v['videoId'], ensure_ascii=False)},")
        if v['notes']:
            lines.append('    notes: [')
            for note in v['notes']:
                lines.append(f'      {json.dumps(note, ensure_ascii=False)},')
            lines.append('    ],')
        else:
            lines.append('    notes: [],')
        lines.append('  },')
    lines.append('];')
    return '\n'.join(lines)


def update_videos_astro(astro_path: Path, videos_ts: str, dry_run: bool = False) -> None:
    """Replace the `const videos = [...];` block inside src/pages/videos.astro."""
    content = astro_path.read_text(encoding='utf-8')
    pattern = re.compile(r'const videos\s*=\s*\[.*?\];', flags=re.DOTALL)
    if not pattern.search(content):
        raise RuntimeError(f'Could not locate `const videos = [...];` block in {astro_path}')

    updated = pattern.sub(lambda _m: videos_ts, content, count=1)
    if dry_run:
        print(f'\n[DRY RUN] Would update `const videos` in {astro_path} ({len(videos_ts)} chars).')
        return

    astro_path.write_text(updated, encoding='utf-8')
    print(f'\nUpdated {astro_path} successfully.')


def main():
    parser = argparse.ArgumentParser(
        description='Extract YouTube videos from WordPress WXR XML and populate src/pages/videos.astro'
    )
    parser.add_argument('--xml', default='scripts/videos_export.xml', help='Path to WordPress videos export XML')
    parser.add_argument('--target', default='src/pages/videos.astro', help='Target Astro videos page to update')
    parser.add_argument(
        '--fetch-youtube-titles',
        action=argparse.BooleanOptionalAction,
        default=True,
        help='Fetch video titles directly from YouTube oEmbed (use --no-fetch-youtube-titles to use WP titles)',
    )
    parser.add_argument(
        '--strip-band-prefix',
        action=argparse.BooleanOptionalAction,
        default=True,
        help='Strip leading "Fates Warning - " prefix from fetched YouTube titles',
    )
    parser.add_argument('--dry-run', action='store_true', help='Preview extracted videos without modifying target file')

    args = parser.parse_args()
    xml_path = Path(args.xml)
    target_path = Path(args.target)

    if not xml_path.exists():
        print(f'Error: XML file not found at {xml_path}')
        sys.exit(1)
    if not target_path.exists():
        print(f'Error: Target Astro page not found at {target_path}')
        sys.exit(1)

    print(f'Parsing WordPress videos export: {xml_path}...')
    raw_posts = parse_videos_xml(xml_path)
    unique_posts = deduplicate_videos(raw_posts)

    # Sort descending by release date
    unique_posts.sort(key=lambda item: item['dt'], reverse=True)
    print(f'Resolved {len(unique_posts)} unique YouTube videos (ordered newest first).\n')

    videos_output = []
    yt_fetched = 0
    yt_fallback = 0

    for item in unique_posts:
        vid = item['videoId']
        release_year = item['date_str'][:4] if item['date_str'] else ''
        yt_title = None
        if args.fetch_youtube_titles:
            yt_title = fetch_youtube_title(vid, strip_band_prefix=args.strip_band_prefix)

        if yt_title:
            title = yt_title
            yt_fetched += 1
        else:
            title = item['wp_title']
            yt_fallback += 1

        notes_plain = ' '.join(BeautifulSoup(n, 'html.parser').get_text(' ', strip=True) for n in item['notes'])
        album = resolve_album(title, item['wp_title'], notes_plain, release_year)

        print(f"[{item['date_str'][:10]}] {vid} | {title} | {album} | {len(item['notes'])} note paragraph(s)")
        videos_output.append({
            'title': title,
            'album': album,
            'videoId': vid,
            'notes': item['notes'],
        })

    videos_ts = format_videos_ts_array(videos_output)
    update_videos_astro(target_path, videos_ts, dry_run=args.dry_run)

    print('\n--- Video Import Summary ---')
    print(f'Total videos: {len(videos_output)}')
    print(f'Titles fetched from YouTube: {yt_fetched}')
    print(f'Titles using WP fallback: {yt_fallback}')
    print('Done!')


if __name__ == '__main__':
    main()
