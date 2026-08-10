import React, { useEffect, useRef, useState } from 'react';

const MAX_SUGGESTIONS = 8;

interface SkillAutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  skills: string[];
  'aria-label'?: string;
}

/**
 * スキル名入力用オートコンプリート入力欄
 * 入力中の文字列を含むスキル名候補を一覧から表示する
 */
export const SkillAutocompleteInput: React.FC<SkillAutocompleteInputProps> = ({
  value,
  onChange,
  skills,
  'aria-label': ariaLabel,
}) => {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const updateSuggestions = (text: string) => {
    if (!text) {
      setSuggestions([]);
      setShowSuggestions(false);
      setHighlightedIndex(-1);
      return;
    }

    const filtered = skills
      .filter((skill) => skill.includes(text) && skill !== text)
      .slice(0, MAX_SUGGESTIONS);

    setSuggestions(filtered);
    setShowSuggestions(filtered.length > 0);
    setHighlightedIndex(-1);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    onChange(text);
    updateSuggestions(text);
  };

  const selectSuggestion = (skill: string) => {
    onChange(skill);
    setShowSuggestions(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      if (highlightedIndex >= 0) {
        e.preventDefault();
        selectSuggestion(suggestions[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setHighlightedIndex(-1);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="skill-autocomplete" ref={wrapperRef}>
      <input
        type="text"
        aria-label={ariaLabel}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={() => updateSuggestions(value)}
        autoComplete="off"
      />
      {showSuggestions && (
        <ul className="skill-suggestions">
          {suggestions.map((skill, index) => (
            <li
              key={skill}
              className={index === highlightedIndex ? 'highlighted' : ''}
              onClick={() => selectSuggestion(skill)}
              onMouseEnter={() => setHighlightedIndex(index)}
            >
              {skill}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
