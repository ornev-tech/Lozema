/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import type { ReactNode } from 'react';
import { Button, Icon, IconButton, Skeleton, useReader, useTexts } from '../index';

export interface ListItem {
  id: string;
  /** An avatar, an icon or a small picture. */
  media?: ReactNode;
  title: string;
  href?: string | undefined;
  text?: ReactNode;
  /** At the end, such as an amount or a badge. */
  value?: ReactNode;
  actions?: ReactNode;
}
export interface ItemListProps {
  /** Names the list when no heading does. */
  label?: string | undefined;
  items: readonly ListItem[];
  /** The one that is open beside the list. */
  current?: string | undefined;
  /** Said when there are no items. Without it a short sentence stands here. */
  empty?: ReactNode;
  /** The first items are on their way: gray shapes stand in their place. */
  loading?: boolean | undefined;
  /** A button under the list asks for more items. Leave it out when all are there. */
  onMore?: (() => void) | undefined;
  loadingMore?: boolean | undefined;
  /** The ids of the chosen items. With `onChoose` a box stands before each item. */
  chosen?: readonly string[] | undefined;
  onChoose?: ((chosen: string[]) => void) | undefined;
}

/** A short list of records. For many records use the grid. */
export function ItemList({ label, items, current, empty, loading = false, onMore, loadingMore = false, chosen = [], onChoose }: ItemListProps) {
  const texts = useTexts();
  if (loading) return <section aria-busy="true" aria-label={label ?? texts.loading}><Skeleton count={3} /></section>;
  if (!items.length) return empty ?? <p className="lz-muted">{texts.noDataTitle}</p>;
  const list = (
    <ul className="lz-items" aria-label={label}>
      {items.map(({ id, media, title, href, text, value, actions }) => (
        <li key={id} aria-current={id === current || undefined}>
          {/* Not `Checkbox`: its groups and cards would come along to every page with a short list. */}
          {onChoose ? <label className="lz-check"><input type="checkbox" className="lz-check-box" aria-label={title} checked={chosen.includes(id)} onChange={event => onChoose(event.target.checked ? [...chosen, id] : chosen.filter(one => one !== id))} /></label> : null}
          {media}
          <div className="lz-items-text">
            {href ? <a href={href}><bdi>{title}</bdi></a> : <bdi>{title}</bdi>}
            {text ? <div className="lz-muted">{text}</div> : null}
          </div>
          {value === undefined ? null : <div>{value}</div>}
          {actions}
        </li>
      ))}
    </ul>
  );
  return onMore ? <div className="lz-feed-box">{list}<Button busy={loadingMore} onClick={onMore}>{texts.showMore}</Button></div> : list;
}

export interface SavedFile {
  id: string;
  name: string;
  /** The address of the file, for the button that downloads it. */
  href?: string | undefined;
  /** In bytes. */
  size?: number | undefined;
  /** It can be shown here. Its name becomes a button that calls `onPreview`. */
  preview?: boolean | undefined;
  /** Beside the size, such as who added it. */
  text?: ReactNode;
}
export interface FileListProps {
  /** Names the list when no heading does. */
  label?: string | undefined;
  files: readonly SavedFile[];
  /** Shows a file that has `preview`, such as in `ImageViewer`. */
  onPreview?: ((id: string) => void) | undefined;
  onRemove?: ((id: string) => unknown) | undefined;
}

const DOWNLOAD = { ar: 'تنزيل', en: 'Download' };

/** Files that are saved already. New ones are added with `FileUpload`. */
export function FileList({ label, files, onPreview, onRemove }: FileListProps) {
  const texts = useTexts();
  const reader = useReader();
  if (!files.length) return null;
  return (
    <ul className="lz-files" aria-label={label}>
      {files.map(({ id, name, href, size, preview, text }) => (
        <li key={id}>
          <Icon name="file" />
          {preview && onPreview ? <Button variant="quiet" size="sm" className="lz-file-name" onClick={() => onPreview(id)}><bdi className="lz-clip">{name}</bdi></Button> : <bdi className="lz-clip">{name}</bdi>}
          <span className="lz-file-tools">
            {href ? <Button variant="quiet" size="sm" className="lz-btn-icon" icon="download" href={href} download={name} aria-label={`${DOWNLOAD[reader.language]} ${name}`} /> : null}
            {onRemove ? <IconButton icon="trash" size="sm" label={texts.removeItem.replace('#', name)} onClick={() => onRemove(id)} /> : null}
          </span>
          {size === undefined && !text ? null : <span className="lz-field-hint">{size === undefined ? null : <bdi>{formatNumber(size / 1_048_576, reader, { maximumFractionDigits: size < 104_858 ? 3 : 1 })} {texts.megabytes}</bdi>}{size !== undefined && text ? ' · ' : null}{text}</span>}
        </li>
      ))}
    </ul>
  );
}

export interface Fact {
  label: string;
  value?: ReactNode;
  hint?: ReactNode;
  /** For a code, a phone number or an address of the web: it always runs from left to right. */
  ltr?: boolean | undefined;
}
export interface KeyValueListProps {
  items: readonly Fact[];
  /** `grid` puts the name above its value and several facts side by side. */
  layout?: 'columns' | 'grid' | undefined;
}

/** The facts of a record. A missing value shows a dash and is read out as empty. */
export function KeyValueList({ items, layout = 'columns' }: KeyValueListProps) {
  const texts = useTexts();
  return (
    <div className="lz-facts-box">
      <dl className={layout === 'grid' ? 'lz-facts lz-facts-grid' : 'lz-facts'}>
        {items.map(({ label, value, hint, ltr }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {value === undefined || value === null || value === '' ? (
                <>
                  <span aria-hidden="true">—</span>
                  <span className="lz-sr">{texts.empty}</span>
                </>
              ) : (
                <bdi className={ltr ? 'lz-num lz-ltr' : undefined}>{value}</bdi>
              )}
              {hint ? <div className="lz-field-hint">{hint}</div> : null}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
