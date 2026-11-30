DROP POLICY IF EXISTS "Authenticated users can upload to shared-files" ON storage.objects;
CREATE POLICY "Authenticated users can upload to shared-files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'shared-files'
  AND (storage.foldername(name))[1] = (select auth.uid()::text)
);