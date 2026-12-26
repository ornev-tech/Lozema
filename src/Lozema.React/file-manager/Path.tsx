/** @jsxImportSource react */
import { Icon } from '../index';
import { useWords } from './words';

export interface PathProps {
  path: readonly { id: string; name: string }[];
  root: string;
  onOpen: (folder: string | null) => void;
}
/** The folders from the top to this one. The last one is where the reader is. */
export function Path({ path, root, onOpen }: PathProps) {
  const words = useWords();
  const all = [{ id: null, name: root }, ...path];
  return (
    <nav aria-label={words.path} className="lz-fm-path">
      <ol>
        {all.map(({ id, name }, at) => (
          <li key={id ?? ''} data-folder={id ?? ''}>
            {at ? <Icon name="next" /> : null}
            {at < all.length - 1 ? <button type="button" onClick={() => onOpen(id)}><bdi>{name}</bdi></button> : <span aria-current="location"><bdi>{name}</bdi></span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
