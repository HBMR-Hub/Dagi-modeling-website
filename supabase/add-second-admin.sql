-- Add the second Admin without changing the existing Admin.
-- The account must already exist in Supabase Authentication -> Users.

UPDATE public.profiles AS p
SET role = 'admin'
FROM auth.users AS u
WHERE p.id = u.id
  AND LOWER(u.email) = LOWER('dagimgetachew1994@gmail.com');

-- Verify that the requested account has the Admin role.
SELECT u.email, p.role
FROM auth.users AS u
JOIN public.profiles AS p ON p.id = u.id
WHERE LOWER(u.email) = LOWER('dagimgetachew1994@gmail.com');
