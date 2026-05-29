/* ===============================
   D3X 3D — Конфигурация бота
   ===============================

   BOT_TOKEN — токен от @BotFather
   CHAT_IDS  — массив chat_id получателей (заказ дублируется всем)
   =============================== */

window.D3X_CONFIG = {
    // Бот: @d3x_orders_bot
    BOT_TOKEN: '8759181525:AAHDQzY6ZDx9o8EGdOxZw0CqO8xvcX5Q3qY',

    // Получатели заказов:
    //   @DENIS_T_M   — 268919874
    //   @d3x_studio  — 8247039340
    CHAT_IDS: ['268919874', '8247039340'],

    // Fallback: если автоотправка не сработает — откроется этот чат
    FALLBACK_TELEGRAM: 'https://t.me/d3x_studio'
};
