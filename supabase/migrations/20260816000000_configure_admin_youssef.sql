-- Configure the Convertify administrator account (server-side role assignment only).
-- The account itself must be created through Supabase Auth (Dashboard or secure admin process).
-- Never store passwords or service-role keys in migrations.

-- 1) Assign admin role to the target account if it already exists.
INSERT INTO public.user_roles (user_id, role)
SELECT p.user_id, 'admin'::public.app_role
FROM public.profiles p
WHERE lower(coalesce(p.email, '')) IN (
  'youssefabdallah.701@gmail.com',
  'yb109324@gmail.com'
)
ON CONFLICT (user_id, role) DO NOTHING;

-- 2) Keep handle_new_user creating the normal user role, but grant admin automatically
--    for the configured administrator email when a new account is created.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (user_id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    coalesce(NEW.raw_user_meta_data ->> 'display_name', NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (user_id) DO UPDATE
    SET email = coalesce(EXCLUDED.email, public.profiles.email),
        display_name = coalesce(public.profiles.display_name, EXCLUDED.display_name),
        updated_at = now();

  INSERT INTO public.user_credits (user_id, credits)
  VALUES (NEW.id, 20)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  IF lower(coalesce(NEW.email, '')) = 'youssefabdallah.701@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;