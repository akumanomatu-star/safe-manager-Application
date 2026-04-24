// 裏方プログラム：アプリが死んでいてもOSがこれを呼び出す
self.addEventListener('push', function (event) {
    let data = { title: '緊急警報', body: '家族が救助を求めています！' };
    if (event.data) {
        data = event.data.json();
    }

    const options = {
        body: data.body,
        icon: 'icon.png',
        badge: 'icon.png',
        vibrate: [500, 110, 500, 110, 500, 110, 500], // 激しい振動
        data: { url: '/' },
        tag: 'emergency-alert', // 重複防止
        requireInteraction: true, // ユーザーが消すまで出し続ける
        actions: [
            { action: 'open', title: '地図を確認' }
        ]
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

// 通知をクリックした時の動作
self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    event.waitUntil(
        clients.openWindow(event.notification.data.url)
    );
});