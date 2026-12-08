# Storage architecture

## Live bucket inventory

The Supabase Storage API was queried without listing objects or changing metadata.

| Bucket | Public | Size limit | Allowed MIME types | Status |
|---|---:|---:|---|---|
| `avatars` | Yes | 8 MiB | `image/jpeg`, `image/png`, `image/webp` | Live metadata verified; matches local migration |

No `progress-backups` or `track-files` bucket was observed. No local backup/file-upload workflow uses Storage.

## Local policies

The base migration defines:

- Public read for `avatars` to `anon` and `authenticated` where `bucket_id = 'avatars'`.
- Authenticated insert only when the first folder segment in the object name equals `auth.uid()`.
- Authenticated update and delete only for that same user's folder; update also checks the destination path.

These policy expressions were not inspected in the live SQL catalog. The bucket is public by design, so a public URL is not an access-control boundary.

## Application workflows

### Signup avatar

`signUpAction` validates file size <= 8 MiB and declared MIME type, creates the Auth user, then uses the server-only admin client to upload to `<user-id>/profile.<extension>` with `upsert: true` and update `profiles.avatar_path`.

### Profile avatar change

`uploadAvatarAction` authenticates the user, validates size/type, uploads to `<user-id>/<random-uuid>.<extension>`, obtains a public URL, then updates the profile path. The current action does not remove a previous random-named avatar.

### Retrieval

The authenticated dashboard and public share page derive public URLs using `getPublicUrl`. No signed URL workflow was found.

## Naming, validation, and cleanup

- User folder prefixes are UUIDs; signup uses a stable `profile` filename, while profile changes use random UUID filenames.
- The server checks the browser-provided MIME type and size. No independent image signature/content scan was found.
- Signup failures after account creation can leave the account without an avatar; a successful upload followed by failed profile update can leave an unlinked object.
- Replacing a profile avatar does not delete the previous random object. This can grow storage usage over time.
- No avatar cleanup on profile deletion was found in the application. The local storage policies do not themselves define an Auth-user cascade for `storage.objects`.
- No backup is uploaded to Storage; track export is a browser JSON download.

## CRUD evidence

Storage bucket metadata was successfully read. No object listing, upload, update, download, or delete was performed. No user files were inspected. Live Storage policy definitions and actual object ownership remain unverified.

## Recommendations

1. Keep this bucket limited to profile photos; do not store private exports or backups in a public bucket.
2. Plan an owned-object cleanup workflow when avatars are replaced or accounts are deleted.
3. Consider validating file contents server-side if avatar uploads become a higher-risk surface.
4. Continue using the Storage API; do not manipulate `storage.objects` rows directly with SQL.
