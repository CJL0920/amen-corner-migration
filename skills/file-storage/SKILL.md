---
name: file-storage
description: Persisting files to cloud storage. Files are private by default. Public files use permanent URLs. Private files use fileKey + getFile for secure, time-limited access.
---

# File Storage

## Quick Reference

| Mode | Store | Access | Expiry |
|------|-------|--------|--------|
| **Private** (default) | `fileKey` | Call `getFile(fileKey)` → use returned URL | URL valid 10min |
| **Public** | `url` | Direct link | Never |

## Upload

Two upload methods: `sourceUrl` (preferred for large files) and `content` (small files only).

**Size limits:**
- `sourceUrl`: up to **128MB** — file is fetched server-side, efficient for large files
- `content`: up to **~36MB** — entire content travels through JSON-RPC; use only for small files
- For files larger than ~36MB, always use `sourceUrl`

```typescript
// Private (default) - store the fileKey
const { fileKey, fileName } = await uploadFile(sdk, {
  fileName: "sensitive.pdf",
  sourceUrl: "https://example.com/document.pdf",
  mimeType: "application/pdf",
});
// Store fileKey (not url - it expires in 10min)

// Public - opt in with private: false and store the URL
const { url, fileKey, fileName } = await uploadFile(sdk, {
  fileName: "report.pdf",
  sourceUrl: "https://example.com/document.pdf",
  mimeType: "application/pdf",
  private: false,
});
// Store url - works forever, shareable

// Upload with direct content (small files only, <36MB)
const { fileKey } = await uploadFile(sdk, {
  fileName: "data.json",
  content: JSON.stringify({ key: "value" }),
  mimeType: "application/json",
});

// Upload base64 binary content (small files only, <36MB)
const { fileKey } = await uploadFile(sdk, {
  fileName: "image.png",
  content: base64ImageData,
  isBase64: true,
  mimeType: "image/png",
});
```

## List Files

```typescript
const { files, hasMore, totalCount } = await listFiles(sdk, {});
// files: [{ fileKey, fileName, url, mimeType, size, isPrivate }]

// Search by name
const { files } = await listFiles(sdk, { search: "report" });
```

To access files from another agent, ask Sidekick:

```typescript
const result = await sdk.sidekickWithSchema(
  "Use the fileStorage tool to list files in the calendar_hero agent directory",
  Type.Object({
    files: Type.Array(Type.Object({
      fileKey: Type.String(),
      fileName: Type.String(),
    })),
  }),
);
```

## Get File

```typescript
// By fileKey (preferred - exact match)
const { url, mimeType, fileName } = await getFile(sdk, { fileKey: "abc123..." });

// By fileName (backward compat - may have multiple matches)
const { url, mimeType, fileName } = await getFile(sdk, { fileName: "report.pdf" });
```

**For private files**: Always call `getFile` before displaying - URLs expire in 10min.

## Delete

```typescript
await deleteFile(sdk, { fileKey: "abc123..." });
// Or by name: { fileName: "report.pdf" }
```

## File Organization

- Files stored as: `{userId}/{agentDirectory}/{fileName}`
- Agents access their own directory only
- Sidekick can access all agent directories for the user
- Public URLs: `/v1/cloud-storage/{userId}/{agentDir}/{fileName}` (permanent, direct)
- Private URLs: `/v1/cloud-storage/p/{userId}/{agentDir}/{fileKey}?t={token}` (time-limited, fileName hidden)

## Client-Side File Uploads

When users upload files through your agent's UI, **never base64-encode the file into `call()` params** — this crashes the browser for files over ~50MB. Use `uploadFile` from the client SDK instead:

```typescript
// In your React component (App.tsx)
import { call, uploadFile } from "@dev-agents/sdk-client";

const handleFileUpload = async (file: File) => {
  // Upload directly to S3 (no base64, no memory issues)
  const { downloadUrl } = await uploadFile(file);

  // Pass the URL to your server function
  await call<typeof processFile>("processFile", {
    fileUrl: downloadUrl,
    fileName: file.name,
  });
};
```

Then in your server function, use `sourceUrl` to persist the file:

```typescript
export const processFile = serverFunction({
  params: Type.Object({
    fileUrl: Type.String(),
    fileName: Type.String(),
  }),
  execute: async (sdk, { fileUrl, fileName }) => {
    const { fileKey } = await uploadFile(sdk, {
      fileName,
      sourceUrl: fileUrl,
      mimeType: "application/octet-stream",
    });
    // Store fileKey in your database
  },
});
```

## Input Trigger Attachments

Shared files (mobile share sheet, Chrome extension) have **24hr expiring URLs**. Persist immediately:

```typescript
for (const attachment of params.attachments || []) {
  if (attachment.data.startsWith("http")) {
    const { fileKey } = await uploadFile(sdk, {
      fileName: attachment.name || `file-${Date.now()}`,
      sourceUrl: attachment.data,
      mimeType: attachment.contentType,
    });
    // Store fileKey in your database
  }
}
```

| Content Type | Action |
|-------------|--------|
| `text/*` | Use `data` directly (text content) |
| `image/*`, `application/*`, files | **Persist** - URL expires in 24hr |

## Key Rules

1. **Private is the default**: Store `fileKey` unless you explicitly need a public file
2. **Public files**: Set `private: false`, then store `url` - permanent, shareable, anyone with link can access
3. **Private files**: Store `fileKey` - call `getFile` when user needs access (10min URL)
4. **Input attachments**: Persist immediately (URLs expire in 24hr)
5. **Same filename conflict**: Use `fileKey` to distinguish public vs private versions
6. **Large files (>36MB)**: Always use `sourceUrl`, never `content` — inline content exceeding the limit is rejected with a `ContentTooLarge` error
7. **Maximum file size**: 128MB via `sourceUrl`
