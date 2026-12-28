import type { JSX } from 'preact';
import type { Video } from '../api/types';
import type { CreatorCopy } from '../i18n';
import { formatCount, formatDate, formatShort } from '../logic/format';

interface Props {
  readonly videos: readonly Video[];
  readonly copy: CreatorCopy;
  readonly htmlLang: string;
  readonly onBack: () => void;
}

/** Every video with RePasito as collaborator, newest first. */
export function VideosView({ videos, copy, htmlLang, onBack }: Props): JSX.Element {
  return (
    <>
      <button type="button" class="cx-linkbtn cx-back" onClick={onBack}>‹ {copy.assetsBack}</button>
      <div class="cx-stack cx-stack--tight cx-pad">
        <h1 class="cx-h1">{copy.videosPageTitle}</h1>
        <p class="cx-small cx-muted">{copy.videosPageBody}</p>
      </div>
      <section class="cx-card cx-card--list">
        {videos.map((video) => (
          <article class="cx-video-row" key={`${video.postedAt}-${video.views}`}>
            <div>
              <h2 class="cx-strong">{formatDate(video.postedAt, htmlLang)}</h2>
              {video.url && <a class="cx-small" href={video.url} target="_blank" rel="noopener">{copy.videoOpen}</a>}
            </div>
            <dl class="cx-video-row__figures">
              {([[copy.views, formatShort(video.views, htmlLang)], [copy.likes, formatCount(video.likes, htmlLang)], [copy.shares, formatCount(video.shares, htmlLang)]] as const).map(([label, value]) => (
                <div key={label}><dt class="cx-tiny cx-muted">{label}</dt><dd class="cx-strong">{value}</dd></div>
              ))}
            </dl>
          </article>
        ))}
      </section>
    </>
  );
}
