import type { IconType } from './icons';
import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { CheckOutlined } from '@ant-design/icons';
import './PreferencesPanel.css';

export const SectionCard = ({
  children,
  hint,
  icon: Icon,
  title,
  tone = 'primary',
}: {
  children: ReactNode;
  hint?: string;
  icon?: IconType;
  title: string;
  tone?: 'info' | 'primary' | 'success' | 'warning';
}) => (
  <section className="pp-card">
    <div className="pp-card-head">
      {Icon && (
        <span className={`pp-icon-tile pp-tone-${tone}`}>
          <Icon />
        </span>
      )}
      <div className="pp-card-heading">
        <h3 className="pp-card-title">{title}</h3>
        {hint && <p className="pp-card-hint">{hint}</p>}
      </div>
    </div>
    <div className="pp-card-body">{children}</div>
  </section>
);

export const SwitchRow = ({
  checked,
  description,
  disabled,
  label,
  onChange,
  tone = 'primary',
}: {
  checked: boolean;
  description?: string;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  tone?: 'info' | 'primary' | 'success' | 'warning';
}) => (
  <div
    className={`pp-row ${disabled ? 'is-disabled' : ''}`}
    role="button"
    tabIndex={disabled ? -1 : 0}
    onClick={() => !disabled && onChange(!checked)}
    onKeyDown={(e) => {
      if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        onChange(!checked);
      }
    }}
  >
    <span className={`pp-row-dot pp-tone-${tone}`} />
    <span className="pp-row-text">
      <span className="pp-row-label">{label}</span>
      {description && <span className="pp-row-desc">{description}</span>}
    </span>
    <span
      className={`pp-switch ${checked ? 'is-on' : ''} ${disabled ? 'is-disabled' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
    >
      <span className="pp-switch-thumb" />
    </span>
  </div>
);

export const SelectRow = ({
  children,
  description,
  disabled,
  label,
  tone = 'info',
}: {
  children: ReactNode;
  description?: string;
  disabled?: boolean;
  label: string;
  tone?: 'info' | 'primary' | 'success' | 'warning';
}) => (
  <div className={`pp-row pp-row-control ${disabled ? 'is-disabled' : ''}`}>
    <span className={`pp-row-dot pp-tone-${tone}`} />
    <span className="pp-row-text">
      <span className="pp-row-label">{label}</span>
      {description && <span className="pp-row-desc">{description}</span>}
    </span>
    <span className="pp-row-control-slot">{children}</span>
  </div>
);

export const OptionCard = ({
  active,
  children,
  className = '',
  onClick,
}: {
  active?: boolean;
  children: ReactNode;
  className?: string;
  onClick?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}) => (
  <button
    type="button"
    className={`pp-option-card ${active ? 'is-active' : ''} ${className}`}
    onClick={onClick}
  >
    {children}
    {active && (
      <span className="pp-check-badge">
        <CheckOutlined />
      </span>
    )}
  </button>
);

export const ThemePreview = ({ mode }: { mode: 'auto' | 'dark' | 'light' }) => (
  <div className={`pp-theme-preview pp-theme-${mode}`}>
    <div className="pp-theme-side">
      <span className="pp-theme-logo" />
      <span className="pp-theme-line" />
      <span className="pp-theme-line short" />
    </div>
    <div className="pp-theme-main">
      <span className="pp-theme-top" />
      <div className="pp-theme-grid">
        <span />
        <span />
      </div>
    </div>
  </div>
);

export const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="pp-kbd">{children}</kbd>
);
