import { useEffect, useId, useMemo, useState } from 'react';
import type { ButtonHTMLAttributes, ChangeEvent, InputHTMLAttributes, ReactNode } from 'react';

import { Link } from 'react-router';

import logoDark from '../../assets/brand/logo-dark.png';
import logoLight from '../../assets/brand/logo-light.png';
import { BRAND_NAME } from '../brand';
import styles from './ui.module.css';

export { Spinner } from './Spinner';

/** Largeur / hauteur de l'image du logo (890 × 505 après recadrage). */
const LOGO_RATIO = 890 / 505;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary';
  /** Flèche dans un cercle blanc, pour l'action principale d'un écran. */
  arrow?: boolean;
};

export function Button({
  variant = 'primary',
  arrow = false,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={[styles.button, styles[variant], arrow && styles.withArrow, className]
        .filter(Boolean)
        .join(' ')}
    >
      {arrow ? <span>{children}</span> : children}
      {arrow && (
        <span className={styles.arrow} aria-hidden="true">
          <ArrowIcon />
        </span>
      )}
    </button>
  );
}

/**
 * Même pilule que `Button`, mais pour une navigation (balise `a`) plutôt qu'une action :
 * utile sur un écran d'état (page introuvable, accès refusé…) où le bouton mène ailleurs.
 */
export function LinkButton({
  to,
  variant = 'primary',
  className,
  children,
}: {
  to: string;
  variant?: 'primary' | 'secondary';
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={[styles.button, styles[variant], className].filter(Boolean).join(' ')}>
      {children}
    </Link>
  );
}

export function ArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 12h13M13 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Logo Access Digital Groupe (DEC-117) : image fournie par le fondateur, fond transparent.
 * `size` règle la hauteur ; `tone="light"` pour un fond sombre (pied de page).
 */
export function Logo({ size = 40, tone = 'dark' }: { size?: number; tone?: 'dark' | 'light' }) {
  return (
    <span className={styles.logo}>
      <img
        src={tone === 'light' ? logoLight : logoDark}
        alt={BRAND_NAME}
        height={Math.round(size * 1.4)}
        width={Math.round(size * 1.4 * LOGO_RATIO)}
        className={styles.logoImage}
      />
    </span>
  );
}

/**
 * Logo cliquable : ramène toujours à l'accueil principal (site public), sans déconnecter.
 * Utilisé dans toutes les mises en page (public, accès, vendeur, admin).
 */
export function LogoLink({
  size = 40,
  tone = 'dark',
  className,
}: {
  size?: number;
  tone?: 'dark' | 'light';
  className?: string | undefined;
}) {
  return (
    <Link
      to="/"
      className={`${styles.logoLink} ${className ?? ''}`}
      aria-label={`${BRAND_NAME}, accueil`}
    >
      <Logo size={size} tone={tone} />
    </Link>
  );
}

/** Carte blanche arrondie, ombre légère. */
export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string | undefined;
}) {
  return <div className={[styles.card, className].filter(Boolean).join(' ')}>{children}</div>;
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'prefix'> & {
  label: string;
  hint?: string;
  error?: string | undefined;
  optional?: boolean;
  /** Affiché avant la saisie : texte (« +221 ») ou icône. */
  prefix?: ReactNode;
  /** Élément collé à droite de la saisie, par exemple le bouton œil. */
  trailing?: ReactNode;
};

/** Libellé visible, aide et erreur reliées au champ (WCAG : aria-describedby). */
export function TextField({
  label,
  hint,
  error,
  optional = false,
  prefix,
  trailing,
  ...input
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');
  const field = (
    <input
      {...input}
      id={id}
      className={styles.input}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy || undefined}
    />
  );
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label} {optional && <span className={styles.optional}>(facultatif)</span>}
      </label>
      {prefix || trailing ? (
        <div className={styles.inputGroup}>
          {prefix && (
            <span className={styles.prefix} aria-hidden="true">
              {prefix}
            </span>
          )}
          {field}
          {trailing}
        </div>
      ) : (
        field
      )}
      {hint && (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing'>;

/** Mot de passe avec bouton œil pour l'afficher ou le masquer. */
export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <button
          type="button"
          className={styles.toggle}
          aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          <EyeIcon crossed={visible} />
        </button>
      }
    />
  );
}

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
      {crossed && (
        <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | undefined;
  children: ReactNode;
};

export function Checkbox({ checked, onChange, error, children }: CheckboxProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <div className={styles.checkbox}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.checked)}
        />
        <label htmlFor={id}>{children}</label>
      </div>
      {error && (
        <span id={`${id}-error`} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}

type NoticeProps = {
  tone?: 'info' | 'danger' | 'success' | 'warning';
  title: string;
  children?: ReactNode;
};

export function Notice({ tone = 'info', title, children }: NoticeProps) {
  return (
    <div
      className={`${styles.notice} ${styles[tone]}`}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      <strong>{title}</strong>
      {children}
    </div>
  );
}

type ChoiceGroupProps<T extends string> = {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

/** Choix exclusif présenté en pilules, construit sur de vrais boutons radio (accessibles). */
export function ChoiceGroup<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: ChoiceGroupProps<T>) {
  return (
    <fieldset className={styles.choices}>
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.choice}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

type FileFieldProps = {
  label: string;
  hint?: string;
  error?: string | undefined;
  accept: string;
  file: File | null;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
};

/**
 * Choix d'une photo : bouton en français (le contrôle natif s'affiche dans la langue du
 * navigateur) et aperçu de l'image choisie. Sur téléphone, propose l'appareil photo.
 */
export function FileField({ label, hint, error, accept, file, onChange }: FileFieldProps) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  const preview = useMemo(
    () => (file && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <label className={styles.filePicker} htmlFor={id}>
        {preview && <img className={styles.preview} src={preview} alt="Aperçu de la photo" />}
        <span>
          <span className={styles.fileAction}>
            {file ? 'Changer de photo' : 'Prendre ou choisir une photo'}
          </span>
          <br />
          <span className={styles.fileName}>{file ? file.name : 'Aucune photo choisie'}</span>
        </span>
        <input
          id={id}
          type="file"
          accept={accept}
          className={styles.visuallyHidden}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={onChange}
        />
      </label>
      {hint && (
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}
