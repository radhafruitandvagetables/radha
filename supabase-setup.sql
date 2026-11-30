create extension if not exists pgcrypto;
create table public.products(id uuid primary key default gen_random_uuid(),name_hi text not null,name_en text,category text not null check(category in('vegetables','fruits')),price numeric(10,2),unit text not null default 'किलो',stock numeric(10,2) not null default 0,image_url text,is_active boolean not null default true,created_at timestamptz default now(),updated_at timestamptz default now());
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade,full_name text,role text not null default 'customer' check(role in('customer','admin')));
create table public.orders(id uuid primary key default gen_random_uuid(),order_number bigint generated always as identity unique,customer_id uuid references auth.users(id) on delete set null,customer_name text not null,customer_phone text not null,delivery_address text not null,notes text,status text not null default 'pending' check(status in('pending','confirmed','preparing','out_for_delivery','delivered','cancelled')),subtotal numeric(12,2) not null default 0,created_at timestamptz default now(),updated_at timestamptz default now());
create table public.order_items(id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id) on delete cascade,product_id uuid references public.products(id) on delete set null,product_name_hi text not null,unit text not null,quantity numeric(10,2) not null check(quantity>0),unit_price numeric(10,2) not null,line_total numeric(12,2) not null);
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin'); $$;
create or replace function public.new_profile() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','')) on conflict do nothing; return new; end; $$;
drop trigger if exists auth_user_profile on auth.users;
create trigger auth_user_profile after insert on auth.users for each row execute function public.new_profile();
alter table public.products enable row level security; alter table public.profiles enable row level security; alter table public.orders enable row level security; alter table public.order_items enable row level security;
create policy "public active products" on public.products for select to anon,authenticated using(is_active or public.is_admin());
create policy "admin product control" on public.products for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "profile read" on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
create policy "admin profile update" on public.profiles for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "order read" on public.orders for select to authenticated using(customer_id=auth.uid() or public.is_admin());
create policy "admin order update" on public.orders for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "order items read" on public.order_items for select to authenticated using(public.is_admin() or exists(select 1 from public.orders o where o.id=order_id and o.customer_id=auth.uid()));
create or replace function public.place_order(p_customer_name text,p_customer_phone text,p_delivery_address text,p_notes text,p_items jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare oid uuid; ono bigint; it jsonb; p public.products%rowtype; q numeric; total numeric; sub numeric:=0;
begin
if length(trim(coalesce(p_customer_name,'')))<2 then raise exception 'नाम लिखें'; end if;
if length(regexp_replace(coalesce(p_customer_phone,''),'\D','','g'))<10 then raise exception 'सही मोबाइल नंबर लिखें'; end if;
if length(trim(coalesce(p_delivery_address,'')))<8 then raise exception 'पूरा पता लिखें'; end if;
if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 then raise exception 'कार्ट खाली है'; end if;
insert into public.orders(customer_id,customer_name,customer_phone,delivery_address,notes) values(auth.uid(),trim(p_customer_name),trim(p_customer_phone),trim(p_delivery_address),nullif(trim(coalesce(p_notes,'')),'')) returning id,order_number into oid,ono;
for it in select * from jsonb_array_elements(p_items) loop
select * into p from public.products where id=(it->>'product_id')::uuid and is_active for update;
if not found then raise exception 'सामान उपलब्ध नहीं'; end if;
q:=(it->>'quantity')::numeric;
if q<=0 or q>p.stock then raise exception '% का पर्याप्त स्टॉक नहीं',p.name_hi; end if;
if p.price is null then raise exception '% की कीमत Admin Panel में भरें',p.name_hi; end if;
total:=round(p.price*q,2);
insert into public.order_items(order_id,product_id,product_name_hi,unit,quantity,unit_price,line_total) values(oid,p.id,p.name_hi,p.unit,q,p.price,total);
update public.products set stock=stock-q where id=p.id; sub:=sub+total;
end loop;
update public.orders set subtotal=sub where id=oid;
return jsonb_build_object('order_id',oid,'order_number',ono,'subtotal',sub);
end; $$;
revoke all on function public.place_order(text,text,text,text,jsonb) from public;
grant execute on function public.place_order(text,text,text,text,jsonb) to anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do update set public=true;
create policy "public product image read" on storage.objects for select using(bucket_id='product-images');
create policy "admin image insert" on storage.objects for insert to authenticated with check(bucket_id='product-images' and public.is_admin());
create policy "admin image update" on storage.objects for update to authenticated using(bucket_id='product-images' and public.is_admin()) with check(bucket_id='product-images' and public.is_admin());
create policy "admin image delete" on storage.objects for delete to authenticated using(bucket_id='product-images' and public.is_admin());
insert into public.products(name_hi,name_en,category,price,unit,stock,is_active) values
('नया आलू','New Potato','vegetables',null,'किलो',0,true),
('पुराना आलू','Old Potato','vegetables',null,'किलो',0,true),
('प्याज','Onion','vegetables',null,'किलो',0,true),
('टमाटर','Tomato','vegetables',null,'किलो',0,true),
('बैंगन','Brinjal','vegetables',null,'किलो',0,true),
('भिंडी','Okra','vegetables',null,'किलो',0,true),
('लौकी','Bottle Gourd','vegetables',null,'किलो',0,true),
('तुरई','Ridge Gourd','vegetables',null,'किलो',0,true),
('करेला','Bitter Gourd','vegetables',null,'किलो',0,true),
('कद्दू','Pumpkin','vegetables',null,'किलो',0,true),
('टिंडा','Apple Gourd','vegetables',null,'किलो',0,true),
('परवल','Pointed Gourd','vegetables',null,'किलो',0,true),
('गिलकी','Sponge Gourd','vegetables',null,'किलो',0,true),
('कुंदरू','Ivy Gourd','vegetables',null,'किलो',0,true),
('अरबी','Taro Root','vegetables',null,'किलो',0,true),
('शकरकंद','Sweet Potato','vegetables',null,'किलो',0,true),
('जिमीकंद (सूरन)','Elephant Foot Yam','vegetables',null,'किलो',0,true),
('कटहल','Jackfruit','vegetables',null,'किलो',0,true),
('मूली','Radish','vegetables',null,'किलो',0,true),
('गाजर','Carrot','vegetables',null,'किलो',0,true),
('चुकंदर','Beetroot','vegetables',null,'किलो',0,true),
('शलजम','Turnip','vegetables',null,'किलो',0,true),
('पालक','Spinach','vegetables',null,'किलो',0,true),
('मेथी','Fenugreek Leaves','vegetables',null,'किलो',0,true),
('धनिया','Coriander Leaves','vegetables',null,'किलो',0,true),
('पुदीना','Mint Leaves','vegetables',null,'किलो',0,true),
('हरी मिर्च','Green Chilli','vegetables',null,'किलो',0,true),
('लाल मिर्च','Red Chilli','vegetables',null,'किलो',0,true),
('हरी प्याज','Spring Onion','vegetables',null,'किलो',0,true),
('फूलगोभी','Cauliflower','vegetables',null,'किलो',0,true),
('पत्तागोभी','Cabbage','vegetables',null,'किलो',0,true),
('ब्रोकली','Broccoli','vegetables',null,'किलो',0,true),
('शिमला मिर्च','Capsicum','vegetables',null,'किलो',0,true),
('मटर','Green Peas','vegetables',null,'किलो',0,true),
('फ्रेंच बीन्स','French Beans','vegetables',null,'किलो',0,true),
('ग्वार फली','Cluster Beans','vegetables',null,'किलो',0,true),
('बरबटी','Yardlong Beans','vegetables',null,'किलो',0,true),
('सेम','Hyacinth Beans','vegetables',null,'किलो',0,true),
('सहजन की फली','Drumstick','vegetables',null,'किलो',0,true),
('खीरा','Cucumber','vegetables',null,'किलो',0,true),
('ककड़ी','Kakdi Cucumber','vegetables',null,'किलो',0,true),
('पेठा','Ash Gourd','vegetables',null,'किलो',0,true),
('कच्चा केला','Raw Banana','vegetables',null,'किलो',0,true),
('कच्चा पपीता','Raw Papaya','vegetables',null,'किलो',0,true),
('अदरक','Ginger','vegetables',null,'किलो',0,true),
('लहसुन','Garlic','vegetables',null,'किलो',0,true),
('नींबू','Lemon','vegetables',null,'किलो',0,true),
('करी पत्ता','Curry Leaves','vegetables',null,'किलो',0,true),
('मशरूम','Mushroom','vegetables',null,'किलो',0,true),
('स्वीट कॉर्न','Sweet Corn','vegetables',null,'किलो',0,true),
('सेब','Apple','fruits',null,'किलो',0,true),
('केला','Banana','fruits',null,'किलो',0,true),
('अनार','Pomegranate','fruits',null,'किलो',0,true),
('अंगूर','Grapes','fruits',null,'किलो',0,true),
('संतरा','Orange','fruits',null,'किलो',0,true),
('मौसंबी','Sweet Lime','fruits',null,'किलो',0,true),
('पपीता','Papaya','fruits',null,'किलो',0,true),
('अमरूद','Guava','fruits',null,'किलो',0,true),
('चीकू','Sapodilla','fruits',null,'किलो',0,true),
('नाशपाती','Pear','fruits',null,'किलो',0,true),
('तरबूज','Watermelon','fruits',null,'किलो',0,true),
('खरबूजा','Muskmelon','fruits',null,'किलो',0,true),
('आम (मौसमी)','Mango (Seasonal)','fruits',null,'किलो',0,true),
('लीची','Lychee','fruits',null,'किलो',0,true),
('जामुन','Java Plum','fruits',null,'किलो',0,true),
('सीताफल','Custard Apple','fruits',null,'किलो',0,true),
('स्ट्रॉबेरी','Strawberry','fruits',null,'किलो',0,true),
('आड़ू','Peach','fruits',null,'किलो',0,true),
('आलूबुखारा','Plum','fruits',null,'किलो',0,true),
('अंजीर','Fig','fruits',null,'किलो',0,true),
('अनानास','Pineapple','fruits',null,'किलो',0,true),
('नारियल','Coconut','fruits',null,'किलो',0,true),
('कीवी','Kiwi','fruits',null,'किलो',0,true),
('ड्रैगन फ्रूट','Dragon Fruit','fruits',null,'किलो',0,true),
('मीठा नींबू','Sweet Lemon','fruits',null,'किलो',0,true),
('एवोकाडो','Avocado','fruits',null,'किलो',0,true);
