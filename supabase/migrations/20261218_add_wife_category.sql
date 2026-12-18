-- Adds a "wife" category (money given to / spent on the user's wife).
alter table public.expenses drop constraint expenses_category_check;
alter table public.expenses add constraint expenses_category_check check (category = any (array['food','groceries','transport','housing','bills','shopping','health','entertainment','education','travel','wife','other']));
