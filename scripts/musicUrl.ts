import { readFile } from 'node:fs/promises';
import process from 'node:process';

const articleUrl = new URL('../blog/music/index.mdx', import.meta.url);
const musicHost = 'music.163.com';
const audioPath = '/song/media/outer/url';
const shortLinkHost = '163cn.tv';
const maxRedirects = 5;
const usage = '用法：pnpm music [网易云单曲链接或歌曲 ID]';

const isSongId = (value: string) => /^\d+$/.test(value);
const toAudioUrl = (id: string) =>
  `https://${musicHost}${audioPath}?id=${id}.mp3`;

const isHttpUrl = (url: URL) =>
  (url.protocol === 'http:' || url.protocol === 'https:') &&
  !url.username &&
  !url.password &&
  !url.port;

const getTrackId = (url: URL | null) => {
  if (
    !url ||
    !isHttpUrl(url) ||
    (url.hostname !== musicHost && !url.hostname.endsWith(`.${musicHost}`))
  ) {
    return null;
  }

  const songUrl = url.hash.startsWith('#/')
    ? new URL(url.hash.slice(1), url.origin)
    : url;

  const path = songUrl.pathname.replace(/\/$/, '');
  const songPath = path.match(/^\/(?:m\/)?song(?:\/(\d+))?$/);
  if (!songPath && path !== audioPath) return null;

  const queryId = songUrl.searchParams.get('id') ?? '';
  const id = songPath ? songPath[1] ?? queryId : queryId.replace(/\.mp3$/, '');
  return isSongId(id) ? id : null;
};

const resolveShortLink = async (url: URL | null) => {
  for (let redirects = 0; redirects < maxRedirects; redirects++) {
    if (!url || url.hostname !== shortLinkHost || !isHttpUrl(url)) return url;
    const response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    const location = response.headers.get('location');
    await response.body?.cancel();
    if (!location || response.status < 300 || response.status >= 400) {
      return null;
    }
    url = URL.parse(location, url);
  }
  return url;
};

const convertMusicList = async () => {
  const article = await readFile(articleUrl, 'utf8');
  const musicList = article.match(/^<MusicList\b[\s\S]*?^\/>/m)?.[0];
  if (!musicList) throw new Error('找不到博客文章里的 MusicList。');

  return musicList.replace(
    /(\bsrc\s*:\s*)(['"])([^'"]*)\2/g,
    (match: string, prefix: string, quote: string, source: string) => {
      const id = getTrackId(URL.parse(source));
      return id ? `${prefix}${quote}${toAudioUrl(id)}${quote}` : match;
    },
  );
};

const run = async (args: string[]) => {
  if (args.length === 0) {
    return convertMusicList();
  }

  const source = args[0]?.trim();
  if (args.length !== 1 || !source) {
    throw new Error(usage);
  }

  if (source === '--help' || source === '-h') {
    return usage;
  }

  const id = isSongId(source)
    ? source
    : getTrackId(await resolveShortLink(URL.parse(source)));
  if (!id) {
    throw new Error('无法识别网易云单曲链接或歌曲 ID。');
  }
  return toAudioUrl(id);
};

try {
  console.log(await run(process.argv.slice(2)));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
