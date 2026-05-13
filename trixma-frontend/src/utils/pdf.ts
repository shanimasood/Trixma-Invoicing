import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { API_URL } from '../constants/config';
import { getAuthToken } from '../store/auth.store';

// Downloads the PDF straight to cache (binary, no JS-memory base64 dance)
// then opens the system share sheet so the user can save / mail / print it.
export async function downloadAndShareInvoicePdf(invoiceId: string, invoiceNumber: string) {
  const token = getAuthToken();
  if (!token) throw new Error('You are signed out — log in again.');

  const filename = `invoice-${invoiceNumber}.pdf`;
  const url = `${API_URL}/invoices/${invoiceId}/pdf`;
  const destination = new File(Paths.cache, filename);

  // Best-effort cleanup so we don't share a stale copy on retry.
  try {
    if (destination.exists) destination.delete();
  } catch {
    // Ignore — downloadFileAsync will overwrite.
  }

  const file = await File.downloadFileAsync(url, destination, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Invoice ${invoiceNumber}`,
    UTI: 'com.adobe.pdf',
  });
}
