नई Radha वेबसाइट: Customer Store + Admin Panel

1) नया Supabase project बनाएँ.
2) SQL Editor में supabase-setup.sql पूरा Run करें.
3) Project Settings > API से Project URL और Publishable key लें.
4) config.js में दोनों PASTE_ placeholders बदलें. service_role/secret key कभी न डालें.
5) Authentication > Users में Add user से अपना Admin email/password बनाएँ.
6) उस user का UUID लेकर SQL Editor में चलाएँ:
   update public.profiles set role='admin' where id='यहाँ-अपना-UUID';
7) सभी फाइलें नई GitHub repository के root में upload करें; Settings > Pages में main / root enable करें.
8) /admin.html खोलकर login करें; सभी 76 उत्पादों की कीमत और stock भरें.
9) टेस्ट ऑर्डर करें, फिर वेबसाइट ग्राहकों को दें.

व्यवसाय: Radha Fruit & Vegetables
Phone/WhatsApp: 8733042025
Email: radhafruitandvagetables@gmail.com
Address: Bagheshree Complex, Near Akshram School, Airport Chokdi, Varsamedi, Anjar, Gujarat, India
Free Home Delivery

ध्यान दें: 76 उत्पादों की कीमत NULL और stock 0 रखा गया है; वास्तविक कीमत/स्टॉक Admin Panel से भरना होगा. यह सुरक्षा के लिए जरूरी है. ग्राहक checkout तभी कर पाएँगे जब कीमत और पर्याप्त stock उपलब्ध होगा.
