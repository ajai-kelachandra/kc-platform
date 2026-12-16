-- New pictures must be WebP and 1 MB or smaller. Pictures already uploaded stay as they are.
-- Safe to run more than once. Run after the earlier files.

UPDATE storage.buckets SET file_size_limit = 1048576, allowed_mime_types = ARRAY['image/webp'] WHERE id = 'menu-images';

SELECT 'Only WebP pictures up to 1 MB are accepted' AS result;
