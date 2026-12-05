-- Fictional store catalog shared with the guest demo.
insert into public.dispatch_products (sku, name, stock) values
  ('CN-041', 'Canvas carryall', 3),
  ('ST-228', 'Stoneware mug', 5),
  ('LN-119', 'Linen notebook', 18),
  ('DS-071', 'Desk tray', 14),
  ('TP-234', 'Travel pouch', 24),
  ('CL-016', 'Cotton throw', 11)
on conflict do nothing;

insert into public.dispatch_orders (id, destination, sku, quantity, cutoff, prep, stage) values
  (1042, 'Pune', 'LN-119', 2, 990, 58, 'Packing'),
  (1041, 'Mumbai', 'CN-041', 3, 990, 40, 'Picking'),
  (1040, 'Bengaluru', 'DS-071', 3, 990, 42, 'Packing'),
  (1039, 'Surat', 'CN-041', 4, 990, 27, 'Picking'),
  (1038, 'Hyderabad', 'ST-228', 5, 990, 26, 'Picking'),
  (1037, 'Chennai', 'CL-016', 1, 1080, 25, 'Ready'),
  (1036, 'Jaipur', 'CN-041', 2, 990, 22, 'Picking'),
  (1035, 'Ahmedabad', 'ST-228', 2, 990, 29, 'Picking'),
  (1034, 'Kochi', 'TP-234', 3, 990, 32, 'Packing'),
  (1033, 'Delhi', 'CN-041', 2, 1080, 30, 'Picking'),
  (1032, 'Kolkata', 'LN-119', 4, 1080, 35, 'Picking'),
  (1031, 'Indore', 'TP-234', 2, 1080, 20, 'Packing'),
  (1030, 'Nagpur', 'CL-016', 2, 1080, 19, 'Picking'),
  (1029, 'Goa', 'LN-119', 1, 1080, 23, 'Packing'),
  (1028, 'Lucknow', 'DS-071', 3, 1080, 30, 'Picking'),
  (1027, 'Mysuru', 'CL-016', 2, 1080, 24, 'Packing'),
  (1026, 'Noida', 'TP-234', 4, 1080, 34, 'Picking'),
  (1025, 'Thane', 'LN-119', 2, 1080, 17, 'Packing'),
  (1024, 'Vadodara', 'DS-071', 1, 1080, 28, 'Picking'),
  (1023, 'Nashik', 'CL-016', 3, 1080, 20, 'Ready')
on conflict do nothing;

insert into public.dispatch_payments (id, checkout, minutes, day, amount, method, outcome, events) values
  ('PAY-2086', 'CHK-3091', 926, 'today', 1899, 'Card', '{"status":"failed","cause":"declined"}', '[{"label":"Checkout started","minutes":924,"reference":"CHK-3091"},{"label":"Payment submitted","minutes":925,"reference":"Card"},{"label":"Card issuer declined the authorization","minutes":926}]'),
  ('PAY-2085', 'CHK-3090', 914, 'today', 2499, 'Card', '{"status":"succeeded"}', '[{"label":"Checkout started","minutes":912,"reference":"CHK-3090"},{"label":"Payment submitted","minutes":913,"reference":"Card"},{"label":"Payment succeeded","minutes":914}]'),
  ('PAY-2084', 'CHK-3089', 892, 'today', 1249, 'UPI', '{"status":"failed","cause":"timeout"}', '[{"label":"Checkout started","minutes":890,"reference":"CHK-3089"},{"label":"Payment submitted","minutes":891,"reference":"UPI"},{"label":"Gateway response window expired","minutes":892}]'),
  ('PAY-2083', 'CHK-3088', 875, 'today', 949, 'UPI', '{"status":"pending"}', '[{"label":"Checkout started","minutes":873,"reference":"CHK-3088"},{"label":"Payment submitted","minutes":874,"reference":"UPI"},{"label":"Payment pending","minutes":875}]'),
  ('PAY-2082', 'CHK-3087', 788, 'today', 3249, 'Card', '{"status":"failed","cause":"authentication"}', '[{"label":"Checkout started","minutes":786,"reference":"CHK-3087"},{"label":"Payment submitted","minutes":787,"reference":"Card"},{"label":"Cardholder verification session expired","minutes":788}]'),
  ('PAY-2075', 'CHK-3080', 971, 'yesterday', 1599, 'Card', '{"status":"failed","cause":"declined"}', '[{"label":"Checkout started","minutes":969,"reference":"CHK-3080"},{"label":"Payment submitted","minutes":970,"reference":"Card"},{"label":"Card issuer declined the authorization","minutes":971}]')
on conflict do nothing;
