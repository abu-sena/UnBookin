import type { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { render } from '@testing-library/react';
import messages from '@/messages/id.json';

export function wrap(node: ReactNode) {
  return (
    <NextIntlClientProvider locale="id" messages={messages}>
      {node}
    </NextIntlClientProvider>
  );
}

export function renderWithIntl(node: ReactNode) {
  return render(wrap(node));
}
