export const MAX_PROJECT_ASSETS = 5;
export const MAX_ASSET_SIZE = 15 * 1024 * 1024;
export const MAX_ASSET_TOTAL_SIZE = 40 * 1024 * 1024;

const extensionTypes: Record<string, string> = {
  avif: "image/avif",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  pdf: "application/pdf",
  png: "image/png",
  txt: "text/plain",
  webp: "image/webp",
};

const allowedTypes = new Set(Object.values(extensionTypes));

export function resolveAssetContentType(fileName: string, suppliedType: string) {
  if (allowedTypes.has(suppliedType.toLowerCase())) return suppliedType.toLowerCase();
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return extensionTypes[extension] ?? null;
}

export function isAllowedAssetType(contentType: string) {
  return allowedTypes.has(contentType.toLowerCase());
}
