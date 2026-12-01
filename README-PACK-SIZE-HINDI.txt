RADHA FRUIT & VEGETABLES — PACK SIZE UPDATE

IMPORTANT: Take a Supabase backup before running the migration.

1) In Supabase Dashboard > SQL Editor, run pack-size-migration.sql once.
   - It adds pack-size fields and updates the place_order function.
   - It sets existing product prices to NULL so you can enter the new base prices.
   - It does NOT change product image_url values or delete uploaded photos.
   - It does not delete existing stock values.
2) Upload/replace the website files from this ZIP in the existing GitHub repository:
   index.html, style.css, shop.js, admin.html, admin.js, policy.html, config.js,
   sw.js, upi-qr.png. Keep the same repository and GitHub Pages URL.
3) Open Admin Panel:
   - Vegetables: enter price for 250 g.
   - Fruits: enter price for 500 g.
   - Piece products (e.g. coconut): choose Piece and enter price per piece.
   - Enter total stock in kg for weight products, or piece count for piece products.
4) Customer pack options:
   Vegetables: 250 g, 500 g, 1 kg, 2 kg, 5 kg, 10 kg (10 kg gets 10% off).
   Fruits: 500 g, 1 kg, 2 kg, 5 kg (5 kg gets 5% off).
   Piece products: 1 piece.
5) Stock is shared across pack sizes and is deducted in kg (or pieces).
6) Existing service fee tiers remain: <=₹150 ₹45; ₹151-199 ₹30; ₹200-499 ₹25; >=₹500 free.
   Night fee: ₹30 from 11 PM to 6 AM India time.
7) COD setting remains in the same Admin Panel section. UPI QR and UPI ID are retained.

Do not run the old full supabase-setup.sql again on an existing live database.
Run only pack-size-migration.sql once.
