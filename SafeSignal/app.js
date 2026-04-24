// --- Firebase設定（自分のdatabaseURLを忘れずに足して！） ---
const firebaseConfig = {
    apiKey: "AIzaSyC8f7jUjAtSV0hBorV-rDJuly64TgFPArY",
    authDomain: "safe-signal-manager.firebaseapp.com",
    databaseURL: "https://safe-signal-manager-default-rtdb.firebaseio.com",
    projectId: "safe-signal-manager",
    storageBucket: "safe-signal-manager.firebasestorage.app",
    messagingSenderId: "1097720817769",
    appId: "1:1097720817769:web:0e1b3c17c8fba0d67cdaf8"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

let map, myMarker, otherMarkers = {};
let groupList = [];
let activeIndex = -1;
let emergencyTimer, timeLeft = 10;
let currentMyStatus = "safe";
let currentMode = "create";
let lastLat = 0, lastLng = 0;

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let sirenInterval;

// 1. システム開始（センサー・音・通知の許可）
async function masterStart() {
    audioCtx.resume();
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        try {
            const res = await DeviceMotionEvent.requestPermission();
            if (res === 'granted') window.addEventListener('devicemotion', handleMotion);
        } catch (e) { console.error(e); }
    } else {
        window.addEventListener('devicemotion', handleMotion);
    }
    if ("Notification" in window) Notification.requestPermission();
    document.getElementById('sensor-status').innerText = "センサー：稼働中";
}

// 2. 起動時：自動復帰
window.onload = function () {
    initMap();
    const saved = localStorage.getItem('safe_signal_vfinal_groups');
    if (saved) {
        groupList = JSON.parse(saved);
        updateGroupListUI();
        const lastIndex = localStorage.getItem('safe_signal_vfinal_last');
        if (lastIndex !== null && groupList[lastIndex]) {
            switchGroup(parseInt(lastIndex));
        } else if (groupList.length > 0) {
            switchGroup(0);
        }
    } else { showLogin(true); }
};

function initMap() {
    map = L.map('map', { zoomControl: false }).setView([35.6812, 139.7671], 16); // ズームを深く
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

    // 【高精度GPS設定】
    if (navigator.geolocation) {
        navigator.geolocation.watchPosition(pos => {
            const { latitude: lat, longitude: lng, accuracy } = pos.coords;

            console.log(`精度: ${accuracy}m`);

            // 【重要】精度が悪い（30m以上の誤差）データは信頼しない
            if (accuracy > 30) return;

            // 【重要】わずかな揺れ（約2m以内）なら更新しない
            let dist = Math.sqrt(Math.pow(lat - lastLat, 2) + Math.pow(lng - lastLng, 2));
            if (dist < 0.00002 && lastLat !== 0) return;

            lastLat = lat; lastLng = lng;
            map.setView([lat, lng]); // 地図を自分に追従

            if (activeIndex !== -1) updateMyStatus(lat, lng, currentMyStatus);
        }, err => console.error("GPSエラー:", err), {
            enableHighAccuracy: true, // 最高精度モード
            maximumAge: 0,           // キャッシュを使わない
            timeout: 15000           // 15秒以内に取得
        });
    }
}

// --- データの送受信 ---
function updateMyStatus(lat, lng, status) {
    if (activeIndex === -1) return;
    const current = groupList[activeIndex];
    currentMyStatus = status;

    const userRef = database.ref(`rooms/${current.uniqueKey}/${current.userName}`);
    userRef.onDisconnect().update({ status: "offline", time: Date.now() });

    userRef.set({
        lat: lat,
        lng: lng,
        status: status,
        pref: current.pref,
        time: Date.now(),
        acc: "high"
    });

    if (!myMarker) {
        myMarker = L.circleMarker([lat, lng], { radius: 12, fillOpacity: 1, color: "#fff", weight: 3 }).addTo(map);
        myMarker.bindTooltip("あなた", { permanent: true, direction: 'top', className: 'name-label' });
    }
    myMarker.setLatLng([lat, lng]);
    setMarkerColor(myMarker, status);
    updateUI(status);
}

function listenToGroup() {
    if (activeIndex === -1) return;
    const current = groupList[activeIndex];
    database.ref(`rooms/${current.uniqueKey}`).on('value', snapshot => {
        const data = snapshot.val();
        if (!data) return;
        let anyDanger = false;

        for (let name in data) {
            const user = data[name];
            if (name === current.userName) {
                if (user.status === "safe" && currentMyStatus === "danger") reportSafety();
                continue;
            }
            if (!otherMarkers[name]) {
                otherMarkers[name] = L.circleMarker([user.lat, user.lng], { radius: 10, fillOpacity: 0.8 }).addTo(map);
                otherMarkers[name].bindTooltip(name, { permanent: true, direction: 'top', className: 'name-label' });
            }
            otherMarkers[name].setLatLng([user.lat, user.lng]);
            setMarkerColor(otherMarkers[name], user.status);
            if (user.status === "danger") anyDanger = true;
        }
        if (anyDanger || currentMyStatus === "danger") playSiren();
        else stopSiren();
    });
}

// --- SOS・サイレンロジック（変更なし） ---
function triggerPanic(msg) {
    document.getElementById('sos-overlay').classList.remove('hidden');
    document.getElementById('sos-title').innerText = msg;
    currentMyStatus = "unconfirmed";
    timeLeft = 10;
    if (emergencyTimer) clearInterval(emergencyTimer);
    emergencyTimer = setInterval(() => {
        timeLeft--;
        document.getElementById('sos-timer-big').innerText = timeLeft;
        if (timeLeft <= 0) {
            clearInterval(emergencyTimer);
            updateMyStatus(lastLat, lastLng, "danger");
        }
    }, 1000);
}

function reportSafety() {
    clearInterval(emergencyTimer);
    stopSiren();
    document.getElementById('sos-overlay').classList.add('hidden');
    if (activeIndex !== -1) updateMyStatus(lastLat, lastLng, "safe");
}

function playSiren() {
    if (sirenInterval) return;
    sirenInterval = setInterval(() => {
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + 0.3);
    }, 400);
}
function stopSiren() { clearInterval(sirenInterval); sirenInterval = null; }

function switchGroup(idx) {
    if (activeIndex !== -1) database.ref(`rooms/${groupList[activeIndex].uniqueKey}`).off();
    for (let id in otherMarkers) { map.removeLayer(otherMarkers[id]); }
    otherMarkers = {};
    activeIndex = idx;
    localStorage.setItem('safe_signal_vfinal_last', idx);
    const current = groupList[activeIndex];
    document.getElementById('group-tag').innerText = "G: " + current.groupId;
    document.getElementById('ui-ready').classList.remove('hidden');
    updateGroupListUI();
    listenToGroup();
    toggleMenu(false);
}

function processGroup() {
    const gId = document.getElementById('group-id').value.trim();
    const gPin = document.getElementById('group-pin').value.trim();
    const uName = document.getElementById('user-name').value.trim();
    const uPref = document.getElementById('user-pref').value;
    if (!gId || !gPin || !uName) return alert("全て入力してください");
    const uniqueKey = btoa(unescape(encodeURIComponent(gId + "_" + gPin))).replace(/=/g, "");
    database.ref(`rooms/${uniqueKey}`).once('value').then(snapshot => {
        const exists = snapshot.exists();
        if (currentMode === "create" && exists) alert("既に存在するグループです。");
        else if (currentMode === "join" && !exists) alert("グループが見つかりません。");
        else {
            const isDup = groupList.some(g => g.uniqueKey === uniqueKey && g.userName === uName);
            if (!isDup) groupList.push({ groupId: gId, pin: gPin, userName: uName, uniqueKey: uniqueKey, pref: uPref });
            localStorage.setItem('safe_signal_vfinal_groups', JSON.stringify(groupList));
            showLogin(false);
            switchGroup(groupList.length - 1);
        }
    });
}

// デザイン補完関数
function updateGroupListUI() {
    const container = document.getElementById('group-list-container');
    container.innerHTML = "";
    groupList.forEach((g, i) => {
        const div = document.createElement('div');
        div.className = `group-item ${i === activeIndex ? 'active' : ''}`;
        div.innerHTML = `<strong>${g.groupId}</strong><br><small>${g.userName} (${g.pref})</small>`;
        div.onclick = () => switchGroup(i);
        container.appendChild(div);
    });
}
function setMarkerColor(m, s) {
    const colors = { safe: "#4cd964", danger: "#ff3b30", unconfirmed: "#ffcc00", offline: "#8e8e93" };
    const c = colors[s] || colors.offline;
    m.setStyle({ color: c, fillColor: c });
}
function updateUI(s) {
    const sig = document.getElementById('signal-display');
    if (sig) { sig.className = `signal-${s}`; sig.innerText = s === "safe" ? "安全" : (s === "danger" ? "要救助" : "確認中"); }
}
function toggleMenu(s) { document.getElementById('side-menu').classList[s === false ? 'add' : 'toggle']('hidden'); }
function showLogin(s) { document.getElementById('screen-login').classList[s ? 'remove' : 'add']('hidden'); }
function logout() { if (confirm("全消去？")) { localStorage.clear(); location.reload(); } }
function handleMotion(e) {
    let acc = e.accelerationIncludingGravity;
    if (acc && Math.sqrt(acc.x ** 2 + acc.y ** 2 + acc.z ** 2) > 38 && currentMyStatus === "safe") triggerPanic("衝撃を検知！");
}
function switchTab(mode) {
    currentMode = mode;
    document.getElementById('tab-create').classList.toggle('active', mode === 'create');
    document.getElementById('tab-join').classList.toggle('active', mode === 'join');
}
function remoteReset(target) {
    database.ref(`rooms/${groupList[activeIndex].uniqueKey}/${target}`).update({ status: "safe", time: Date.now() });
}