import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { API_URL } from '../constants/config';
import { getAuthToken } from '../store/auth.store';

export type ExportName =
  | 'invoices'
  | 'invoice-items'
  | 'payments'
  | 'expenses'
  | 'time-entries';

interface RangeParams {
  from?: string;
  to?: string;
}

// Downloads a CSV from the backend and opens the system share sheet so the
// user can save / mail / drop into accounting software. Mirrors the PDF flow.
export async function downloadAndShareCsv(name: ExportName, range: RangeParams = {}) {
  const token = getAuthToken();
  if (!token) throw new Error('You are signed out — log in again.');

  const datePart =
    range.from && range.to
      ? `_${range.from}_to_${range.to}`
      : range.from
      ? `_from_${range.from}`
      : range.to
      ? `_to_${range.to}`
      : '';
  const filename = `${name}${datePart}.csv`;

  const qs = new URLSearchParams();
  if (range.from) qs.set('from', range.from);
  if (range.to) qs.set('to', range.to);
  const query = qs.toString();
  const url = `${API_URL}/exports/${name}.csv${query ? `?${query}` : ''}`;

  const destination = new File(Paths.cache, filename);
  try {
    if (destination.exists) destination.delete();
  } catch {
    // Ignore — downloadFileAsync overwrites.
  }

  const file = await File.downloadFileAsync(url, destination, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: `Export — ${name}`,
    UTI: 'public.comma-separated-values-text',
  });
}
