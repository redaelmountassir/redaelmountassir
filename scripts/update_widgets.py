#!/usr/bin/env python3
"""Generate repository-owned profile cards from public GitHub metadata only."""
import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
from html import escape
import json
import os
from pathlib import Path
import re
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo


PALETTE = ['#77eff2', '#ff80cf', '#b8a2ed', '#ffd7aa', '#86d7a5', '#a9b9ed']


def fetch_repos(username):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{0,38}', username):
        raise ValueError('Invalid GitHub username')
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'RedaOS-Public-Widgets', 'X-GitHub-Api-Version': '2022-11-28'}
    token = os.environ.get('GITHUB_TOKEN')
    if token:
        headers['Authorization'] = 'Bearer ' + token
    repos = []
    for page in range(1, 101):
        url = f'https://api.github.com/users/{username}/repos?type=owner&per_page=100&page={page}'
        with urlopen(Request(url, headers=headers), timeout=25) as response:
            items = json.load(response)
        if not isinstance(items, list):
            raise RuntimeError('Expected a GitHub repository list')
        repos.extend(item for item in items if item.get('private') is False)
        if len(items) < 100:
            return repos
    raise RuntimeError('Repository pagination limit reached; cards were not updated')


def window(title, width=420, height=254):
    return [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-label="{escape(title)}">',
            f'<rect x="1" y="1" width="{width-2}" height="{height-2}" rx="3" fill="#151226" stroke="#66527e"/>',
            f'<path d="M1 34H{width-1}" stroke="#66527e"/>',
            '<rect x="14" y="13" width="8" height="8" fill="#77eff2"/>',
            f'<text x="31" y="23" fill="#ff80cf" font-size="13" font-family="DejaVu Sans Mono,Consolas,monospace">{escape(title)}</text>',
            f'<text x="{width-76}" y="23" fill="#b8a2ed" font-size="11" font-family="DejaVu Sans Mono,Consolas,monospace">[-] [#] [x]</text>']


def label(x, y, text, size=12, color='#c9bddb'):
    return f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" font-family="DejaVu Sans Mono,Consolas,monospace">{escape(str(text))}</text>'


def summarize(repos, now):
    public = [r for r in repos if r.get('private') is False]
    originals = [r for r in public if not r.get('fork')]
    cutoff = now - timedelta(days=365)
    updated = sum(bool(r.get('pushed_at')) and datetime.fromisoformat(r['pushed_at'].replace('Z', '+00:00')) >= cutoff for r in originals)
    languages = Counter(r['language'] for r in originals if r.get('language'))
    return {'public_repositories': len(public), 'original_repositories': len(originals), 'stars_earned': sum(r.get('stargazers_count', 0) for r in originals),
            'updated_past_year': updated, 'languages_by_primary_repo_count': dict(languages.most_common()), 'language_repositories': sum(languages.values()),
            'generated_at': now.astimezone(timezone.utc).isoformat(timespec='seconds')}


def render(summary, output, now):
    output.mkdir(parents=True, exist_ok=True)
    stamp = now.astimezone(ZoneInfo('America/New_York')).strftime('%d %b %Y · %H:%M ET')
    svg = window('github.sys / public snapshot')
    for x, y, key, title, color in [(24, 91, 'public_repositories', 'PUBLIC REPOSITORIES', '#77eff2'), (224, 91, 'original_repositories', 'ORIGINAL REPOSITORIES', '#ff80cf'),
                                    (24, 174, 'stars_earned', 'STARS EARNED', '#b8a2ed'), (224, 174, 'updated_past_year', 'UPDATED PAST 12 MO', '#ffd7aa')]:
        svg.extend([label(x, y, summary[key], 38, color), label(x, y+24, title, 10)])
    svg.extend(['<path d="M16 216H404" stroke="#45395b"/>', label(18, 239, stamp + ' · PUBLIC ONLY', 10, '#a99cb8'), '</svg>'])
    stats = '\n'.join(svg)
    svg = window('languages.sys / repository mix')
    langs = list(summary['languages_by_primary_repo_count'].items())
    total = summary['language_repositories']
    top = langs[:5]
    if len(langs) > 5:
        top.append(('Other', sum(n for _, n in langs[5:])))
    for i, (name, count) in enumerate(top):
        y = 62 + i*25
        share = count/total if total else 0
        color = PALETTE[i % len(PALETTE)]
        svg.extend([label(20, y, name, 12, color), f'<rect x="149" y="{y-10}" width="185" height="8" rx="2" fill="#2b2340"/>',
                    f'<rect x="149" y="{y-10}" width="{185*share:.1f}" height="8" rx="2" fill="{color}"/>', label(345, y, f'{share:.0%}', 11)])
    if not top:
        svg.append(label(20, 88, 'No primary-language data available', 12))
    svg.extend(['<path d="M16 216H404" stroke="#45395b"/>', label(18, 234, 'Primary language per original public repository', 10, '#a99cb8'), label(18, 247, 'Repository mix · ' + str(total) + ' classified repos', 9, '#a99cb8'), '</svg>'])
    languages = '\n'.join(svg)
    local = now.astimezone(ZoneInfo('America/New_York'))
    svg = window('PHILADELPHIA', 226, 130)
    svg.extend([label(23, 79, local.strftime('%H:%M'), 36, '#77eff2'), label(161, 77, 'ET', 13, '#ff80cf'), label(18, 102, local.strftime('%d %b %Y'), 10), label(18, 119, 'SNAPSHOT · OPEN LIVE CLOCK >', 9, '#ff80cf'), '</svg>'])
    content = {'github-stats.svg': stats, 'languages.svg': languages, 'clock.svg': '\n'.join(svg), 'stats-data.json': json.dumps(summary, indent=2)+'\n'}
    for name, text in content.items():
        temporary = output / (name + '.tmp')
        temporary.write_text(text, encoding='utf-8')
        temporary.replace(output / name)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--username', default='redaelmountassir')
    parser.add_argument('--data', type=Path, help='Offline public repository snapshot for reproducible previews')
    parser.add_argument('--output', type=Path, default=Path('assets'))
    args = parser.parse_args()
    now = datetime.now(timezone.utc)
    repos = json.loads(args.data.read_text()) if args.data else fetch_repos(args.username)
    summary = summarize(repos, now)
    render(summary, args.output, now)
    print(f"Updated public widgets for {args.username}: {summary['public_repositories']} public repositories")


if __name__ == '__main__':
    main()
