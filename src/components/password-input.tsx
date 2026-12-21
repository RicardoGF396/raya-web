import { useState, type ComponentProps } from 'react';
import { Eye, EyeSlash } from '@phosphor-icons/react';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from 'rgf-ds';
import type { InputSize } from './input';
import { cn } from '@/lib/cn';

/**
 * TODO(rgf-ds): DS-05. The design system has no password field, so every product that asks for one
 * rebuilds this: the reveal toggle, its changing label, and the `type` swap. It is built here out
 * of `InputGroup`, which is the right primitive, but the assembly should live in the design system.
 * See docs/design-system.md.
 */

/// The group carries the height; the padding and type size stay on the control inside it.
const GROUP_SIZES: Record<InputSize, string> = {
  sm: 'h-7',
  default: '',
  lg: 'h-9',
  xl: 'h-10',
};

const CONTROL_SIZES: Record<InputSize, string> = {
  sm: 'text-[0.8rem]',
  default: '',
  lg: '',
  xl: 'px-3 text-base',
};

type PasswordInputProps = Omit<ComponentProps<'input'>, 'type' | 'size'> & {
  size?: InputSize;
  className?: string;
};

export function PasswordInput({ size = 'default', className, ...props }: PasswordInputProps) {
  const [revealed, setRevealed] = useState(false);
  const Icon = revealed ? EyeSlash : Eye;

  return (
    <InputGroup className={cn(GROUP_SIZES[size], className) || undefined}>
      <InputGroupInput
        type={revealed ? 'text' : 'password'}
        className={cn(CONTROL_SIZES[size]) || undefined}
        {...props}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          // Inside a form, a button with no type submits it. Revealing the password must not.
          type="button"
          size="icon-sm"
          variant="ghost"
          // The label states what the press will do, and `aria-pressed` states where it is now, so
          // a screen reader announces the change without the icon having to carry it.
          aria-label={revealed ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={revealed}
          onClick={() => setRevealed((shown) => !shown)}
        >
          <Icon aria-hidden />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
