// بيانات الربط العامة لمشروع جارك (Garak) على Supabase (المفتاح العام publishable فقط)
window.GARAK_CONFIG = {
  url: "https://qadpatuwiddjufhpiiog.supabase.co",
  key: "sb_publishable_x-X6_rISIr0YuaIqNqqvlw_9fXrsM5n",
  // زر «الدخول بحساب Google» يظهر فقط لو مُفعّل في Supabase (Authentication → Providers → Google).
  // Supabase بيرجّع 400 "Unsupported provider" طالما مش مفعّل، فالزر مخفي لحد ما يتفعّل: خلّيها true بعد التفعيل.
  googleAuth: false,
  // ضع هنا المفتاح العام VAPID فقط (اختياري ومجاني 100%) لتفعيل إشعارات الدفع والموقع مغلق
  vapidPublicKey: "BGuto6C5lAl4ThkgyeJrOUmPj4iOxcf56tT9A7cPvo4Y-FBgay-L9tH0yeporrv4dmvORYuTtxXsF8CKJY0OfLc"
};
