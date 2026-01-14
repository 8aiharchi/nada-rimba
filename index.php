<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Nada Rimba Portfolio</title>
    <style>
        body, html { 
            margin: 0; padding: 0; 
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; 
            background: #000; color: #fff; 
            overflow-x: hidden;
            cursor: none; 
        }

        /* --- NEGATIVE CURSOR --- */
        #cursor-container {
            position: fixed; top: 0; left: 0;
            pointer-events: none; z-index: 10001;
            mix-blend-mode: difference; 
        }
        #cursor-circle {
            position: absolute; width: 50px; height: 50px;
            background: #fff; border-radius: 50%;
            transform: translate(-50%, -50%);
            display: flex; align-items: center; justify-content: center;
        }
        #cursor-plus { color: #fff; font-size: 24px; font-weight: 300; line-height: 0; }

        /* --- HERO --- */
        .hero-container { height: 250vh; position: relative; z-index: 1; }
        .hero-bg { position: fixed; top: 0; left: 0; width: 100%; height: 100vh; object-fit: cover; z-index: 1; }
        .model-image { 
            position: fixed; left: 50%; top: 100%; 
            transform: translate3d(-50%, 0, 0); 
            width: 180px; z-index: 10; 
            will-change: transform, top, width;
        }

        #hero-text-block {
            position: fixed; bottom: 12%; left: 50%; 
            transform: translate3d(-50%, 20px, 0);
            text-align: center; z-index: 12; opacity: 0; width: 100%;
        }
        #designName { font-size: 3.5rem; letter-spacing: 15px; text-transform: uppercase; margin-bottom: 20px; }
        .design-statement { font-size: 0.8rem; letter-spacing: 3px; line-height: 2.2; color: #aaa; text-transform: uppercase; }

        /* --- CONTENT WRAPPER --- */
        .content-wrapper { 
            position: relative; z-index: 100; 
            background: #fff; color: #1a1a1a; 
            margin-top: 100vh; padding-bottom: 5vh; 
        }
        .section-title { text-align: center; padding: 100px 0 40px; letter-spacing: 10px; text-transform: uppercase; font-weight: 300; }
        
        .focus-gallery { display: flex; flex-direction: column; align-items: center; gap: 5vh; }
        .focus-item { 
            width: 100%; max-width: 1100px; text-align: center; 
            padding: 100px 0; 
        }
        .focus-item img { 
            width: 80%; height: auto; 
            box-shadow: 0 30px 80px rgba(0,0,0,0.15); 
            will-change: transform, opacity;
        }

        /* --- ARCHIVE & DOWNLOAD --- */
        .archive-section { background: #000; color: #fff; padding: 100px 5%; text-align: center; position: relative; z-index: 110; }
        .download-btn { 
            display: inline-block; margin: 0 auto 60px; padding: 18px 45px; 
            background: transparent; color: #fff; text-decoration: none; 
            letter-spacing: 3px; text-transform: uppercase; font-size: 0.8rem; 
            border: 1px solid #fff; border-radius: 50px; transition: 0.3s;
        }
        .download-btn:hover { background: #fff; color: #000; }

        .archive-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 15px; max-width: 1200px; margin: 0 auto; }
        .archive-item { aspect-ratio: 1/1; overflow: hidden; background: #111; cursor: pointer; }
        .archive-item img { width: 100%; height: 100%; object-fit: cover; filter: grayscale(100%); transition: 0.4s; }
        .archive-item:hover img { filter: grayscale(0%); transform: scale(1.05); }

        /* --- CONTACT --- */
        .contact-section { background: #000; color: #fff; padding: 120px 5%; text-align: center; border-top: 1px solid #222; }
        .contact-links { display: flex; justify-content: center; gap: 50px; margin-top: 50px; }
        .contact-link { color: #fff; text-decoration: none; font-size: 0.8rem; letter-spacing: 3px; text-transform: uppercase; transition: 0.3s; }
        .contact-link:hover { opacity: 0.5; }

        /* --- UI ELEMENTS --- */
        #audio-control { position: fixed; top: 30px; right: 30px; z-index: 10002; mix-blend-mode: difference; font-size: 0.7rem; letter-spacing: 2px; text-transform: uppercase; }
        #loader { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: #000; z-index: 10000; display: flex; justify-content: center; align-items: center; }
        #lightbox { display: none; position: fixed; z-index: 9999; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.95); justify-content: center; align-items: center; }
        #lightbox img { max-width: 90%; max-height: 90%; }
        #lightbox.active { display: flex; }
    </style>
</head>
<body>

    <audio id="bg-music" loop><source src="audio/ambient-track.mp3" type="audio/mpeg"></audio>
    <div id="audio-control" onclick="toggleMusic()"><span id="music-status">Audio Off</span></div>
    
    <div id="cursor-container"><div id="cursor-circle"><span id="cursor-plus">+</span></div></div>
    
    <div id="loader">NADA RIMBA</div>

    <div id="lightbox" onclick="this.classList.remove('active')"><img id="lightboxImg" src=""></div>

    <div class="hero-container">
        <img src="img/perspective.jpg" class="hero-bg" id="bg">
        <img src="img/model.png" class="model-image" id="model">
        <div id="hero-text-block">
            <div id="designName">Nada Rimba</div>
            <div class="design-statement">
                Nada : character or pitch of a sound<br>
                Rimba : "jungle," "forest," or "wilderness"
            </div>
        </div>
    </div>

    <div class="content-wrapper">
        <h2 class="section-title">Design Logic</h2>
        <div class="focus-gallery">
            <div class="focus-item"><img src="img/diagram1.png"><p>Concept</p></div>
            <div class="focus-item"><img src="img/diagram2.png"><p>Shape</p></div>
            <div class="focus-item"><img src="img/diagram3.png"><p>Roof</p></div>
            
            <h2 class="section-title">Final Boards</h2>
            <div class="focus-item"><img src="img/board1.jpg"></div>
            <div class="focus-item"><img src="img/board2.jpg"></div>
            <div class="focus-item"><img src="img/board3.jpg"></div>
            <div class="focus-item"><img src="img/board4.jpg"></div>
            <div class="focus-item"><img src="img/board5.jpg"></div>
            <div class="focus-item"><img src="img/board6.jpg"></div>
            <div class="focus-item"><img src="img/board7.jpg"></div>
            <div class="focus-item"><img src="img/board8.jpg"></div>
        </div>

        <section class="archive-section">
            <h2 class="section-title" style="color:#fff;">Full Project Archive</h2>
            <a href="pdf/Nada_Rimba_Portfolio.pdf" class="download-btn" download>Download PDF Portfolio</a>
            <div class="archive-grid">
                <div class="archive-item" onclick="openLB('img/diagram1.png')"><img src="img/diagram1.png"></div>
                <div class="archive-item" onclick="openLB('img/diagram2.png')"><img src="img/diagram2.png"></div>
                <div class="archive-item" onclick="openLB('img/board1.jpg')"><img src="img/board1.jpg"></div>
                <div class="archive-item" onclick="openLB('img/board2.jpg')"><img src="img/board2.jpg"></div>
                <div class="archive-item" onclick="openLB('img/board3.jpg')"><img src="img/board3.jpg"></div>
                <div class="archive-item" onclick="openLB('img/board4.jpg')"><img src="img/board4.jpg"></div>
                <div class="archive-item" onclick="openLB('img/board5.jpg')"><img src="img/board5.jpg"></div>
                <div class="archive-item" onclick="openLB('img/board6.jpg')"><img src="img/board6.jpg"></div>
            </div>
        </section>

        <section class="contact-section">
            <h2 class="section-title" style="color:#fff; padding-top:0;">Connect</h2>
            <div class="contact-links">
                <a href="mailto:your@email.com" class="contact-link">Email</a>
                <a href="#" class="contact-link">LinkedIn</a>
                <a href="#" class="contact-link">Instagram</a>
            </div>
        </section>

        <footer style="text-align: center; padding: 80px; background: #000; color: #444; letter-spacing: 2px; font-size: 0.7rem;">
            &copy; 2026 NADA RIMBA
        </footer>
    </div>

    <script>
        const cursor = document.getElementById('cursor-container');
        const audio = document.getElementById('bg-music');
        const model = document.getElementById('model');
        const bg = document.getElementById('bg');
        const textBlock = document.getElementById('hero-text-block');

        document.addEventListener('mousemove', (e) => {
            cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
        });

        function toggleMusic() {
            if (audio.paused) { 
                audio.play(); 
                document.getElementById('music-status').innerText = "Audio On"; 
            } else { 
                audio.pause(); 
                document.getElementById('music-status').innerText = "Audio Off"; 
            }
        }

        function openLB(src) {
            document.getElementById('lightboxImg').src = src;
            document.getElementById('lightbox').classList.add('active');
        }

        // Trigger audio on first scroll
        let audioStarted = false;
        window.onload = () => { document.getElementById('loader').style.display = 'none'; };

        window.addEventListener('scroll', () => {
            if (!audioStarted) { toggleMusic(); audioStarted = true; }

            const scroll = window.scrollY;
            const vh = window.innerHeight;
            
            // --- HERO ANIMATION ---
            let progress = Math.min(scroll / (vh * 1.5), 1);
            
            // Model: Rising, Scaling, then shrinking upward
            let modelTop = 100 - (progress * 140); 
            let modelWidth = 180 + (Math.sin(progress * Math.PI) * 450); 
            model.style.top = modelTop + "%";
            model.style.width = modelWidth + "px";

            // Text Block: Travels UP with the model
            if (progress > 0.6) {
                let textOpacity = (progress - 0.6) * 2.5;
                let textMove = (progress - 0.6) * 180; // Moves text up as you scroll
                textBlock.style.opacity = Math.min(1, textOpacity);
                textBlock.style.transform = `translate3d(-50%, -${textMove}px, 0)`;
            } else {
                textBlock.style.opacity = 0;
            }

            bg.style.filter = `blur(${progress * 20}px) brightness(${1 - progress * 0.7})`;

            // --- GALLERY ZOOM LOGIC ---
            const items = document.querySelectorAll('.focus-item');
            const screenCenter = vh / 2;
            items.forEach(item => {
                const rect = item.getBoundingClientRect();
                if (rect.top < vh && rect.bottom > 0) {
                    const itemCenter = rect.top + (rect.height / 2);
                    const dist = Math.abs(screenCenter - itemCenter);
                    let scale = 1.25 - (dist / vh);
                    scale = Math.max(0.85, Math.min(1.25, scale));
                    let opacity = 1.2 - (dist / (vh * 0.6));
                    item.style.transform = `scale3d(${scale}, ${scale}, 1)`;
                    item.style.opacity = Math.max(0.3, Math.min(1, opacity));
                }
            });
        });
    </script>
</body>
</html>