// --- Firebase設定を貼り替えてください ---
const firebaseConfig = {
    apiKey: "AIzaSyC8f7jUjAtSV0hBorV-rDJuly64TgFPArY",
    authDomain: "safe-signal-manager.firebaseapp.com",
    projectId: "safe-signal-manager",
    storageBucket: "safe-signal-manager.firebasestorage.app",
    messagingSenderId: "1097720817769",
    appId: "1:1097720817769:web:0e1b3c17c8fba0d67cdaf8"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

let map;
let markers = {};
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let sirenInterval;

// 地方別の県リスト（ラズパイのLED制御用）
const regions = {
    "北海道・東北": ["北海道", "青森", "岩手", "宮城", "秋田", "山形", "福島"],
    "関東": ["茨城", "栃木", "群馬", "埼玉", "千葉", "東京", "神奈川"],
    "中部": ["新潟", "富山", "石川", "福井", "山梨", "長野", "岐阜", "静岡", "愛知"],
    "近畿": ["三重", "滋賀", "京都", "大阪", "兵庫", "奈良", "和歌山"],
    "中国・四国": ["鳥取", "島根", "岡山", "広島", "山口", "徳島", "香川", "愛媛", "高知"],
    "九州・沖縄": ["福岡", "佐賀", "長崎", "熊本", "大分", "宮崎", "鹿児島", "沖縄"]
};

window.onload = () => {
    map = L.map('map').setView([35.6812, 139.7671], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    startMonitoring();
};

function startMonitoring() {
    database.ref('rooms').on('value', snapshot => {
        const rooms = snapshot.val();
        if (!rooms) return;

        let totalDanger = 0;
        let dangerList = [];

        // 地方別のSOS集計用
        let regionCounts = { "北海道・東北": 0, "関東": 0, "中部": 0, "近畿": 0, "中国・四国": 0, "九州・沖縄": 0 };

        for (let roomKey in rooms) {
            const users = rooms[roomKey];
            for (let name in users) {
                const user = users[name];
                const id = roomKey + "_" + name;

                if (user.status === "danger") {
                    totalDanger++;
                    dangerList.push({ name, ...user });

                    // どの地方か判定してカウント
                    for (let r in regions) {
                        if (regions[r].includes(user.pref)) {
                            regionCounts[r]++;
                            break;
                        }
                    }

                    if (!markers[id]) {
                        markers[id] = L.circleMarker([user.lat, user.lng], { radius: 15, color: "red", fillColor: "red", fillOpacity: 0.7 }).addTo(map);
                        markers[id].bindTooltip(name + " (" + user.pref + ")", { permanent: true });
                    }
                    markers[id].setLatLng([user.lat, user.lng]);
                } else if (markers[id]) {
                    map.removeLayer(markers[id]);
                    delete markers[id];
                }
            }
        }
        updateUI(totalDanger, dangerList);
        console.log("地方別SOS集計（ラズパイ用）:", regionCounts);
    });
}

function updateUI(count, list) {
    document.getElementById('danger-count').innerText = count;
    const logList = document.getElementById('log-list');
    if (count > 0) {
        playSiren();
        logList.innerHTML = list.map(u => `<div style="background:#200; padding:10px; margin-bottom:5px; border-left:4px solid red;"><b>${u.name}</b> (${u.pref})<br><small>${new Date(u.time).toLocaleTimeString()}</small></div>`).join('');
    } else {
        stopSiren();
        logList.innerHTML = "異常なし";
    }
}

function playSiren() {
    if (sirenInterval) return;
    sirenInterval = setInterval(() => {
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(900, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, audioCtx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.8, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + 0.3);
    }, 450);
}
function stopSiren() { clearInterval(sirenInterval); sirenInterval = null; }