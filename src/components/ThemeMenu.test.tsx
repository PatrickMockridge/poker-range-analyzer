// @spec U-CONTROL U-LOCAL
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { control, controls } from '../test/dom';
import { setThemeChoice } from '../theme/store';
import { THEME_STORAGE_KEY } from '../theme/theme';
import { ThemeMenu } from './ThemeMenu';

beforeEach(() => {
  localStorage.clear();
  setThemeChoice('system');
});

describe('control: app.theme', () => {
  it('opens the appearance menu and returns focus on Escape', () => {
    render(<ThemeMenu />);
    const trigger = control('app.theme');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(controls('app.theme.option')).toHaveLength(5);
    fireEvent.keyDown(controls('app.theme.option')[0]!, { key: 'Escape' });
    expect(controls('app.theme.option')).toHaveLength(0);
    expect(trigger).toHaveFocus();
  });
});

describe('control: app.theme.option', () => {
  it('selects a theme, persists it, and applies data-theme', () => {
    render(<ThemeMenu />);
    fireEvent.click(control('app.theme'));
    const options = controls('app.theme.option');
    fireEvent.click(options[2]!);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('ivory');
    expect(document.documentElement.dataset.theme).toBe('ivory');
    expect(document.documentElement.dataset.themeChoice).toBe('ivory');
  });

  it('moves with arrow keys and selects with Enter', () => {
    render(<ThemeMenu />);
    fireEvent.click(control('app.theme'));
    const options = controls('app.theme.option');
    expect(options[0]).toHaveFocus();
    fireEvent.keyDown(options[0]!, { key: 'ArrowDown' });
    expect(options[1]).toHaveFocus();
    fireEvent.keyDown(options[1]!, { key: 'Enter' });
    expect(document.documentElement.dataset.themeChoice).toBe('midnight');
    expect(controls('app.theme.option')).toHaveLength(0);
  });
});
