import type { CEFRLevel } from '../types.ts';

interface LevelSelectorProps {
  currentLevel: CEFRLevel;
  onSelectLevel: (level: CEFRLevel) => void;
  disabled?: boolean;
}

/** Native selects keep level selection accessible to touch and keyboard users. */
export function LevelSelector({ currentLevel, onSelectLevel, disabled = false }: LevelSelectorProps) {
  return <label className="lw-level-picker" id="level-selector-container">
    <span className="hidden sm:inline">Your level</span>
    <span className="lw-level-current" aria-hidden="true">{currentLevel}</span>
    <select id="level-selector-trigger-btn" aria-label="German learning level" title="Change your German learning level" value={currentLevel} onChange={event => onSelectLevel(event.target.value as CEFRLevel)} disabled={disabled}>
      <option value="A1">A1 · Beginner</option>
      <option value="A2">A2 · Elementary</option>
      <option value="B1">B1 · Intermediate</option>
      <option value="B2">B2 · Upper intermediate</option>
    </select>
  </label>;
}
