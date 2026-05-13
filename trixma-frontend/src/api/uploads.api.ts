import { api } from './client';

export interface UploadResponse {
  url: string;
}

// Sends a local image (file:// URI from expo-image-picker) to the backend
// and returns the relative URL the backend assigned (e.g. /uploads/images/xxx.jpg).
export async function uploadImage(localUri: string): Promise<string> {
  const ext = (localUri.split('.').pop() || 'jpg').toLowerCase();
  const mime = mimeFromExt(ext);
  const filename = `avatar.${ext}`;

  const form = new FormData();
  // RN's FormData accepts an object describing the local file; TS doesn't model it.
  form.append('file', {
    uri: localUri,
    name: filename,
    type: mime,
  } as unknown as Blob);

  const { data } = await api.post<UploadResponse>('/uploads/image', form, {
    headers: {
      // Override the JSON default so axios + RN attach the multipart boundary.
      'Content-Type': 'multipart/form-data',
    },
    transformRequest: (d) => d as any,
  });

  return data.url;
}

function mimeFromExt(ext: string): string {
  switch (ext) {
    case 'png': return 'image/png';
    case 'webp': return 'image/webp';
    case 'gif': return 'image/gif';
    case 'heic':
    case 'heif': return 'image/heic';
    default: return 'image/jpeg';
  }
}
