import { useEffect, useMemo, useRef, useState } from 'react';
import {
  PauseIcon,
  PlayIcon,
  SpeakerLoudIcon,
  SpeakerOffIcon,
  TrackNextIcon,
  TrackPreviousIcon,
} from '@radix-ui/react-icons';
import { AudioEmbed, List, type AudioEmbedHandle } from 'willa';

export type MusicTrack = {
  title: string;
  src: string;
  songUrl?: string;
  artist?: string;
  album?: string;
};

export type MusicListProps = {
  tracks: Array<MusicTrack>;
  title?: string;
  description?: string;
  className?: string;
  articleSourcePath?: string;
  resolveAssetUrl?: (
    articleSourcePath: string,
    assetPath: string,
  ) => string | undefined;
};

export function MusicList(props: MusicListProps) {
  const {
    tracks,
    title,
    description,
    className,
    articleSourcePath,
    resolveAssetUrl,
  } = props;
  const playerRef = useRef<AudioEmbedHandle | null>(null);
  const shouldPlayAfterChangeRef = useRef(false);
  const lastAudibleVolumeRef = useRef(0.8);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [playErrorIndex, setPlayErrorIndex] = useState<number | null>(null);
  const activeTrack = tracks[activeIndex] ?? tracks[0];

  useEffect(() => {
    if (!tracks.length || activeIndex < tracks.length) return;
    shouldPlayAfterChangeRef.current = false;
    setActiveIndex(0);
  }, [activeIndex, tracks.length]);

  useEffect(() => {
    if (!shouldPlayAfterChangeRef.current) return;
    shouldPlayAfterChangeRef.current = false;

    void playerRef.current?.play().catch(() => {
      setIsPlaying(false);
      setPlayErrorIndex(activeIndex);
    });
  }, [activeIndex]);

  const selectTrack = (index: number, shouldPlay = true) => {
    if (!tracks[index]) return;
    setPlayErrorIndex(null);

    if (index === activeIndex) {
      if (shouldPlay) {
        if (isPlaying) {
          playerRef.current?.pause();
          return;
        }
        void playerRef.current?.play().catch(() => {
          setIsPlaying(false);
          setPlayErrorIndex(index);
        });
      }
      return;
    }

    shouldPlayAfterChangeRef.current = shouldPlay;
    setActiveIndex(index);
  };

  const stepTrack = (direction: -1 | 1) => {
    if (!tracks.length) return;
    const nextIndex = (activeIndex + direction + tracks.length) % tracks.length;
    selectTrack(nextIndex);
  };

  const listItems = useMemo(
    () =>
      tracks.map((track, index) => ({
        id: `${track.src}-${index}`,
        title: track.title,
        description: track.artist ?? '未知音乐人',
        selected: index === activeIndex,
        media:
          index === activeIndex && isPlaying ? <PauseIcon /> : <PlayIcon />,
        extra: (
          <span className="blog-music-track-extra">
            {index === activeIndex && isPlaying ? '播放中' : track.album ?? ''}
          </span>
        ),
      })),
    [activeIndex, isPlaying, tracks],
  );

  if (!activeTrack) return null;

  return (
    <section
      className={['blog-music-list', className].filter(Boolean).join(' ')}
      aria-label={title ?? '音乐列表'}
    >
      <header className="blog-music-list-header">
        <div>
          {title ? <h2 className="blog-music-list-title">{title}</h2> : null}
          {description ? (
            <p className="blog-music-list-description">{description}</p>
          ) : null}
        </div>
        <div className="blog-music-player-actions">
          <span className="blog-music-list-count">{tracks.length} 首</span>
          <div className="blog-music-volume">
            <button
              type="button"
              className="blog-music-control"
              aria-label={volume > 0 ? '静音' : '恢复音量'}
              onClick={() => {
                if (volume > 0) {
                  lastAudibleVolumeRef.current = volume;
                  setVolume(0);
                  return;
                }
                setVolume(lastAudibleVolumeRef.current);
              }}
            >
              {volume > 0 ? <SpeakerLoudIcon /> : <SpeakerOffIcon />}
            </button>
            <input
              className="blog-music-volume-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              aria-label="音量"
              onChange={(event) => {
                const nextVolume = Number(event.target.value);
                if (nextVolume > 0) {
                  lastAudibleVolumeRef.current = nextVolume;
                }
                setVolume(nextVolume);
              }}
            />
          </div>
          <button
            type="button"
            className="blog-music-control"
            aria-label="上一首"
            onClick={() => stepTrack(-1)}
          >
            <TrackPreviousIcon />
          </button>
          <button
            type="button"
            className="blog-music-control"
            aria-label="下一首"
            onClick={() => stepTrack(1)}
          >
            <TrackNextIcon />
          </button>
        </div>
      </header>

      <div className="blog-music-player">
        <AudioEmbed
          ref={playerRef}
          title={activeTrack.title}
          description={activeTrack.artist}
          provider={activeTrack.album}
          volume={volume}
          src={activeTrack.src}
          articleSourcePath={articleSourcePath}
          resolveAssetUrl={resolveAssetUrl}
          className="blog-music-audio"
          onPlay={() => {
            setIsPlaying(true);
            setPlayErrorIndex(null);
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => stepTrack(1)}
          onError={() => {
            setIsPlaying(false);
            setPlayErrorIndex(activeIndex);
          }}
        />
      </div>

      {playErrorIndex === activeIndex ? (
        <p className="blog-music-error" role="status">
          {activeTrack.songUrl ? (
            <>
              这首歌暂时无法在站内播放。
              <a href={activeTrack.songUrl} target="_blank" rel="noreferrer">
                打开网易云音乐
              </a>
            </>
          ) : (
            '这首歌暂时无法播放，请稍后再试。'
          )}
        </p>
      ) : null}

      <List
        className="blog-music-tracks"
        items={listItems}
        variant="panel"
        size="md"
        split
        onItemClick={(item) => {
          const index = listItems.findIndex(
            (listItem) => listItem.id === item.id,
          );
          selectTrack(index);
        }}
      />
    </section>
  );
}
