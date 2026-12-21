import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../src/App';
import { storageBackend } from '../src/lib/storage';

export async function renderApp() {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByTestId('meeting-1');
  await screen.findByTestId('nomination-1');
  return user;
}

export function storageValue(key: string): string | null {
  return storageBackend().getItem(key);
}