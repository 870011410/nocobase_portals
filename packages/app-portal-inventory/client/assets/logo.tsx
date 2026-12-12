import type { ReactElement } from 'react';

/**
 * The portal's logo. Replace the mark with your own artwork, or import an image file:
 * `<img src={logoUrl} alt={title} className='h-7 w-auto' />`.
 */
export function Logo({ title }: { readonly title: string }): ReactElement {
  return (
    <span className='flex min-w-0 items-center gap-2.5'>
      <svg
        aria-hidden='true'
        viewBox='0 0 32 32'
        className='size-8 shrink-0 text-primary'
      >
        <rect width='32' height='32' rx='8' fill='currentColor' />
        <path d='M9 10h14v3H9zm0 5h14v3H9zm0 5h9v3H9z' fill='white' />
      </svg>
      <span className='truncate font-semibold'>{title}</span>
    </span>
  );
}
