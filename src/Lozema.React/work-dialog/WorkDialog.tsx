/** @jsxImportSource react */
import type { IconDrawing } from '@lozema/core';
import { useId, useState } from 'react';
import { dialogParts, IconButton, useCloseGuard, useTexts, type DialogProps } from '../index';
import { classes } from '../shared/styles';
import { useIsWide } from '../shared/useIsWide';
import type { DialogSize } from './place';
import { usePlace } from './usePlace';
import { useWords } from './words';

const { DialogFoot, Modal } = dialogParts;
const FILL: IconDrawing = { name: 'fullScreen', path: 'M4 8v-2a2 2 0 0 1 2 -2h2M4 16v2a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v2M16 20h2a2 2 0 0 0 2 -2v-2' };
const SHRINK: IconDrawing = { name: 'smallScreen', path: 'M15 19v-2a2 2 0 0 1 2 -2h2M15 5v2a2 2 0 0 0 2 2h2M5 15h2a2 2 0 0 1 2 2v2M5 9h2a2 2 0 0 0 2 -2v-2' };

export interface WorkDialogProps extends DialogProps {
  /** People move it by its title, to see what stands behind it. */
  movable?: boolean | undefined;
  /** People change its size at its lower corner. */
  resizable?: boolean | undefined;
  /** The smallest size. Without it 320 by 200. */
  minSize?: DialogSize | undefined;
  /** The largest size. Without it that of the window. */
  maxSize?: DialogSize | undefined;
  /** Adds a button that fills the screen and gives the size before it back. */
  canFill?: boolean | undefined;
}

/** A dialog for longer work: people move it, resize it and fill the screen with it. On a phone it is a Dialog. */
export function WorkDialog({ open, ...props }: WorkDialogProps) {
  return open ? <OpenWorkDialog {...props} /> : null;
}

function OpenWorkDialog({ title, size = 'md', dirty = false, closeOnEscape = true, onClose, onSubmit, footer, movable = false, resizable = false, minSize, maxSize, canFill = false, children }: Omit<WorkDialogProps, 'open'>) {
  const words = useWords();
  const texts = useTexts();
  const id = useId();
  const { close, question } = useCloseGuard(dirty, onClose);
  const { style, said, handle } = usePlace(minSize, maxSize);
  const [isFilled, setFilled] = useState(false);
  /* A phone shows every dialog on its whole screen. */
  const isWide = useIsWide();
  const isFree = isWide && !isFilled;
  const content = (
    <>
      <header className="lz-dialog-head">
        <h2 id={id}>
          {movable && isFree ? (
            <button type="button" className="lz-work-title" aria-describedby={`${id}-move`} onDoubleClick={canFill ? () => setFilled(true) : undefined} {...handle('move')}>{title}</button>
          ) : title}
        </h2>
        {canFill && isWide ? <IconButton icon={isFilled ? SHRINK : FILL} label={isFilled ? words.shrink : words.fill} onClick={() => setFilled(!isFilled)} /> : null}
        <IconButton icon="x" label={texts.close} onClick={close} />
      </header>
      <div className="lz-dialog-body">{children}</div>
      <DialogFoot close={close}>{footer}</DialogFoot>
      {resizable && isFree ? <button type="button" className="lz-work-size" aria-label={words.size} aria-describedby={`${id}-size`} {...handle('size')} /> : null}
      <span id={`${id}-move`} hidden>{words.move}</span>
      <span id={`${id}-size`} hidden>{words.resize}</span>
      <output className="lz-sr">{said}</output>
    </>
  );
  return (
    <Modal className={classes('lz-work', `lz-dialog-${size}`, isFilled && 'lz-work-full', style && isFree && 'lz-work-placed')} style={style} titleId={id} onAsk={closeOnEscape ? close : () => {}}>
      {onSubmit ? (
        <form
          className="lz-dialog-box"
          noValidate
          onSubmit={event => {
            event.preventDefault();
            /* A form in a dialog of a form: React passes the event on to the outer one. */
            event.stopPropagation();
            onSubmit();
          }}
        >
          {content}
        </form>
      ) : (
        <div className="lz-dialog-box">{content}</div>
      )}
      {question}
    </Modal>
  );
}
