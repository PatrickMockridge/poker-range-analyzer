import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { setThemeChoice, useThemeChoice } from '../theme/store';
import { THEME_CHOICES, THEME_LABELS } from '../theme/theme';

/**
 * Header appearance menu.
 *
 * Design: a small popover with a five-option radiogroup. The preference is ambient UI state
 * (`ThemeStore`), not analyzer state. The trigger is `app.theme`; each option is
 * `app.theme.option`.
 *
 * @spec U-CONTROL, U-LOCAL
 * @control app.theme, app.theme.option
 */
export function ThemeMenu() {
  const choice = useThemeChoice();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => Math.max(0, THEME_CHOICES.indexOf(choice)));
  const triggerRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const groupId = useId();
  const liveId = useId();

  useEffect(() => {
    if (!open) return;
    const selected = Math.max(0, THEME_CHOICES.indexOf(choice));
    setActive(selected);
    optionRefs.current[selected]?.focus();
  }, [open, choice]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  const optionRef =
    (index: number) =>
    (node: HTMLButtonElement | null): void => {
      optionRefs.current[index] = node;
    };

  const close = (restoreFocus = true): void => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  const select = (next: (typeof THEME_CHOICES)[number]): void => {
    setThemeChoice(next);
    close();
  };

  const onOptionKey = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(THEME_CHOICES[index]!);
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (index + 1) % THEME_CHOICES.length;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + THEME_CHOICES.length) % THEME_CHOICES.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = THEME_CHOICES.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    setActive(nextIndex);
    optionRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="theme-menu" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`header-link theme-trigger${open ? ' active' : ''}`}
        aria-expanded={open}
        aria-controls={open ? groupId : undefined}
        data-control-id="app.theme"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            close();
          }
        }}
      >
        <span className="theme-trigger-glyph" aria-hidden="true">
          ◐
        </span>
        Appearance
      </button>
      {open && (
        <div id={groupId} className="theme-popover" role="radiogroup" aria-label="Appearance theme">
          {THEME_CHOICES.map((id, index) => {
            const selected = choice === id;
            return (
              <button
                key={id}
                ref={optionRef(index)}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={active === index ? 0 : -1}
                className={`theme-option${selected ? ' selected' : ''}`}
                data-control-id="app.theme.option"
                onClick={() => select(id)}
                onKeyDown={(event) => onOptionKey(event, index)}
              >
                <span className={`theme-swatch theme-swatch-${id}`} aria-hidden="true" />
                <span>{THEME_LABELS[id]}</span>
                <span className="theme-check" aria-hidden="true">
                  {selected ? '✓' : ''}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <span id={liveId} className="sr-only" aria-live="polite">
        {`Appearance: ${THEME_LABELS[choice]}`}
      </span>
    </div>
  );
}
