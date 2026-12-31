// Push only. Deliberately no fetch handler or cache of private pages.
self.addEventListener("push", (event) => {
  let msg = {};
  try {
    msg = event.data.json();
  } catch {}
  const en = msg.lang === "en";
  const texts = {
    status: [
      "आवेदन की स्थिति बदली है। पावती से विवरण देखें।",
      "Application updated. Use your slip to check the details.",
    ],
    documents: [
      "कागज़ात के बारे में ज़रूरी सूचना है। पावती से विवरण देखें।",
      "Documents need attention. Check tracking with your slip.",
    ],
    appointment: [
      "केंद्र पर मुलाकात का समय तय हुआ है। नया समय जाँचें।",
      "Centre visit booked or changed. Check the latest time.",
    ],
    reminder: [
      "आज केंद्र पर आपकी मुलाकात है। समय देखें और कागज़ साथ लाएँ।",
      "Your centre visit is today. Check the time and bring your documents.",
    ],
    closed: [
      "आवेदन पर अंतिम अपडेट आया है। पावती से स्थिति देखें।",
      "A final update is available. Check tracking with your slip.",
    ],
  };
  const body = (
    Object.hasOwn(texts, msg.kind) ? texts[msg.kind] : texts.status
  )[en ? 1 : 0];
  event.waitUntil(
    self.registration.showNotification(
      en ? "Shreeji Jan Seva Kendra" : "श्रीजी जन सेवा केंद्र",
      { body, lang: en ? "en" : "hi", data: { en } },
    ),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.openWindow(
      event.notification.data?.en ? "/en/#track" : "/hi/#track",
    ),
  );
});
