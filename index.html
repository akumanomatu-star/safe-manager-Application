<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Auto Sync Scanner</title>
    <style>
        :root { --accent: #34a853; --bg: #0f172a; --panel: #1e293b; }
        body { font-family: sans-serif; background: var(--bg); color: #fff; margin: 0; padding: 0; }
        .app { max-width: 500px; margin: auto; height: 100vh; display: flex; flex-direction: column; background: var(--panel); position: relative; }
        .p-20 { padding: 20px; box-sizing: border-box; }
        .hidden { display: none !important; }
        
        label { font-size: 11px; color: #94a3b8; font-weight: bold; display: block; margin-top: 15px; }
        input { width: 100%; padding: 14px; border-radius: 12px; border: 1px solid #334155; background: #0f172a; color: white; box-sizing: border-box; margin-top: 5px; font-size: 16px; }
        .btn { width: 100%; padding: 20px; border: none; border-radius: 16px; font-size: 18px; font-weight: bold; cursor: pointer; margin: 10px 0; transition: 0.2s; }
        .btn-main { background: #4285f4; color: white; }
        .btn-save { background: var(--accent); color: white; }

        #load-layer { position: absolute; inset: 0; background: rgba(15,23,42,0.95); z-index: 200; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
        .spinner { width: 60px; height: 60px; border: 6px solid #334155; border-top: 6px solid var(--accent); border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 20px; }
        @keyframes spin { to { transform: rotate(360deg); } }

        #color-preview { width: 100%; border-radius: 12px; margin-top: 15px; border: 2px solid var(--accent); }
    </style>
</head>
<body>

<div class="app">
    <!-- STEP 1 -->
    <div id="view-1" class="p-20">
        <h2 style="text-align:center;">Sheet Auto-Sync</h2>
        <label>担当者名</label>
        <input type="text" id="workerName" value="先生A">
        <button class="btn btn-main" onclick="toView(2)">同期システム起動</button>
    </div>

    <!-- STEP 2 -->
    <div id="view-2" class="p-20 hidden">
        <p style="text-align:center;">送信先： <b>Googleシート</b></p>
        <button class="btn btn-main" onclick="document.getElementById('fileIn').click()" style="height:150px;">📷 名刺を撮る<br><span style="font-size:12px;">（撮ると自動でシートに飛びます）</span></button>
        <input type="file" id="fileIn" accept="image/*" capture="environment" class="hidden" onchange="handleFile(this)">
    </div>

    <!-- ロード画面 -->
    <div id="load-layer" class="hidden">
        <div class="spinner"></div>
        <h3 id="load-msg">解析中...</h3>
        <progress id="prog" value="0" max="100" style="width:80%;"></progress>
    </div>

    <!-- STEP 3 -->
    <div id="view-3" class="p-20 hidden">
        <label>自動抽出された企業名</label>
        <input type="text" id="finalResult">
        
        <button class="btn btn-save" onclick="sendToSheet()">この内容でシートに直接保存</button>
        <button class="btn" style="background:#334155;" onclick="toView(2)">キャンセル</button>
        
        <img id="color-preview">
    </div>
</div>

<canvas id="ocr-canvas" class="hidden"></canvas>
<script src="https://cdn.jsdelivr.net/npm/tesseract.js@4/dist/tesseract.min.js"></script>

<script>
    // 【重要】ここにApps Scriptで発行したURLを貼ってください
    const GAS_URL = "https://script.google.com/macros/s/AKfycbzPFuS1uTO3fqxfh5cQ8lLCq17-SdF38kuynXOSfbI0mUGze-cgSB8n5OFLlKJ-DVa6/exec";

    let tesseract = null;
    let lastImageBase64 = "";

    function toView(n) {
        document.querySelectorAll('.app > div').forEach(el => el.classList.add('hidden'));
        document.getElementById(`view-${n}`).classList.remove('hidden');
    }

    function handleFile(input) { if(input.files[0]) process(input.files[0]); }

    async function process(file) {
        document.getElementById('load-layer').classList.remove('hidden');
        
        const reader = new FileReader();
        reader.onload = async (e) => {
            lastImageBase64 = e.target.result;
            document.getElementById('color-preview').src = lastImageBase64;

            const img = new Image();
            img.src = lastImageBase64;
            await new Promise(r => img.onload = r);

            // OCR用に拡大処理
            const canvas = document.getElementById('ocr-canvas');
            canvas.width = img.width * 2;
            canvas.height = img.height * 2;
            const ctx = canvas.getContext('2d');
            ctx.filter = "grayscale(1) contrast(2)";
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            
            if(!tesseract) {
                tesseract = await Tesseract.createWorker({
                    logger: m => { if(m.status==='recognizing text') document.getElementById('prog').value = m.progress*100; }
                });
                await tesseract.loadLanguage('jpn+eng');
                await tesseract.initialize('jpn+eng');
            }

            const { data } = await tesseract.recognize(canvas);
            const lines = data.lines.map(l => l.text.trim()).filter(l => l.length >= 2);
            const coKeywords = /株式会社|有限会社|合同会社|制作|協会|Inc|Ltd/;
            document.getElementById('finalResult').value = lines.find(l => coKeywords.test(l)) || lines[0] || "要確認";
            
            toView(3);
            document.getElementById('load-layer').classList.add('hidden');
        };
        reader.readAsDataURL(file);
    }

    async function sendToSheet() {
        if(GAS_URL.includes("ここに")) return alert("URLを設定してください");
        
        document.getElementById('load-layer').classList.remove('hidden');
        document.getElementById('load-msg').innerText = "シートへ送信中...";

        const payload = {
            worker: document.getElementById('workerName').value,
            co: document.getElementById('finalResult').value,
            image: lastImageBase64
        };

        try {
            await fetch(GAS_URL, {
                method: "POST",
                mode: "no-cors", // ブラウザ制限を回避
                body: JSON.stringify(payload)
            });
            alert("シートに保存されました！");
            toView(2);
        } catch (e) {
            alert("送信に失敗しました");
        } finally {
            document.getElementById('load-layer').classList.add('hidden');
        }
    }
</script>
</body>
</html>
